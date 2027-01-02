const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const repo = require('../repositories/menuOption.repository');

const router = express.Router();
const managers = [authenticate, authorize('owner', 'admin')];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (res, status, message) =>
    res.status(status).json({ success: false, error: { message } });
const created = (res, data) =>
    data ? res.status(201).json({ success: true, data }) : fail(res, 404, 'Not found');

const checkId = (req, res, next, value) =>
    UUID.test(value) ? next() : fail(res, 400, 'Invalid ID');
router.param('id', checkId);
router.param('addonId', checkId);

function validate(req, res, next) {
    const { name, price } = req.body || {};
    const ok = typeof name === 'string' && name.trim() && name.trim().length <= 50 &&
        typeof price === 'number' && price >= 0 && price <= 1000000 &&
        Number(price.toFixed(2)) === price;
    if (!ok) return fail(res, 400, 'Invalid name or price');
    req.option = { name: name.trim(), price };
    next();
}

router.post('/menu-items/:id/variants', managers, validate, async (req, res) => {
    const { name, price } = req.option;
    created(res, await repo.createVariant(req.user.restaurantId, req.params.id, name, price));
});

router.post('/addons', managers, validate, async (req, res) => {
    const { name, price } = req.option;
    created(res, await repo.createAddon(req.user.restaurantId, name, price));
});

router.put('/menu-items/:id/addons/:addonId', managers, async (req, res) => {
    created(res, await repo.linkAddon(req.user.restaurantId, req.params.id, req.params.addonId));
});

module.exports = router;