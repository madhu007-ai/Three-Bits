const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateId } = require('../validators/menuItem.validator');
const billing = require('../repositories/billing.repository');

const router = express.Router();
const owner = [authenticate, authorize('owner')];
const managers = [authenticate, authorize('owner', 'admin')];
const fail = (res, status, message) =>
    res.status(status).json({ success: false, error: { message } });
const send = (res, data, status = 200) => res.status(status).json({ success: true, data });
const isAmount = (v) => typeof v === 'number' && v >= 0 && v <= 1000000;
const isDate = (v) => v == null || (typeof v === 'string' && !Number.isNaN(Date.parse(v)));

router.put('/settings/vat', owner, async (req, res) => {
    const { vatRate } = req.body || {};
    if (!isAmount(vatRate) || vatRate > 100) return fail(res, 400, 'Invalid VAT rate');
    send(res, await billing.setVat(req.user.restaurantId, vatRate));
});

router.post('/discounts', managers, async (req, res) => {
    const d = req.body || {};
    const ok = typeof d.name === 'string' && d.name.trim() && d.name.length <= 80 &&
        ['percentage', 'flat'].includes(d.type) && isAmount(d.value) && d.value >= 0.01 &&
        (d.type === 'flat' || d.value <= 100) && isAmount(d.minBillAmount ?? 0) &&
        isDate(d.startsAt) && isDate(d.endsAt);
    if (!ok) return fail(res, 400, 'Invalid discount');
    send(res, await billing.createDiscount(req.user.restaurantId, d), 201);
});

router.get('/bills/unbilled', managers, async (req, res) => {
    send(res, await billing.findUnbilled(req.user.restaurantId));
});

router.post('/bills', managers, async (req, res) => {
    const { tableSessionId } = req.body || {};
    if (!/^[0-9a-f-]{36}$/i.test(tableSessionId)) return fail(res, 400, 'Invalid session');
    try {
        send(res, await billing.create(req.user.restaurantId, tableSessionId), 201);
    } catch (error) {
        if (!error.expose) throw error;
        fail(res, 409, error.message);
    }
});

router.post('/bills/:id/void', managers, validateId, async (req, res) => {
    const bill = await billing.voidBill(req.user.restaurantId, req.params.id);
    if (!bill) return fail(res, 404, 'Unpaid bill not found');
    send(res, bill);
});

module.exports = router;