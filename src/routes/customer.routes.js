const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const repo = require('../repositories/customer.repository');
const orders = require('../repositories/order.repository');
const { validateOrder } = require('../validators/order.validator');
const { validateId } = require('../validators/menuItem.validator');
const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 });
const fail = (res, status, message) =>
    res.status(status).json({ success: false, error: { message } });

router.post('/sessions', limiter, async (req, res) => {
    const { qrToken } = req.body || {};
    if (typeof qrToken !== 'string' || !/^[0-9a-f]{64}$/.test(qrToken)) {
        return fail(res, 400, 'Invalid QR code');
    }
    const session = await repo.openSession(qrToken);
    if (!session) return fail(res, 404, 'Invalid QR code');

    const token = jwt.sign({ sessionId: session.sessionId }, process.env.JWT_SECRET,
        { audience: 'guest', expiresIn: '3h' });
    res.json({ success: true, data: { token, tableNumber: session.tableNumber } });
});

async function guest(req, res, next) {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET, { audience: 'guest', algorithms: ['HS256'] });
    } catch {
        return fail(res, 401, 'Please scan the QR code again');
    }
    req.tableSession = await repo.findOpenSession(payload.sessionId);
    if (!req.tableSession) return fail(res, 401, 'Please scan the QR code again');
    next();
}

router.get('/menu', guest, async (req, res) => {
    res.json({ success: true, data: await repo.findMenu(req.tableSession.restaurant_id) });
});
router.post('/orders', limiter, guest, validateOrder, async (req, res) => {
    try {
        const order = await orders.create(req.tableSession, req.body);
        res.status(201).json({ success: true, data: order });
    } catch (error) {
        if (!error.expose) throw error;
        fail(res, 409, error.message);
    }
});

router.get('/orders', guest, async (req, res) => {
    res.json({ success: true, data: await orders.findBySession(req.tableSession.id) });
});
router.post('/orders/:id/cancel', guest, validateId, async (req, res) => {
    const result = await orders.changeStatus({
        orderId: req.params.id, restaurantId: req.tableSession.restaurant_id,
        sessionId: req.tableSession.id, to: 'cancelled', allowedFrom: ['pending']
    });
    if (result.error) return fail(res, result.error, 'Order cannot be cancelled');
    res.json({ success: true, data: result.order });
});
router.get('/bill', guest, async (req, res) => {
    const billing = require('../repositories/billing.repository');
    res.json({ success: true, data: (await billing.findBySession(req.tableSession.id)) ?? null });
});
module.exports = router;