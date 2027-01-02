const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateId } = require('../validators/menuItem.validator');
const orders = require('../repositories/order.repository');

const router = express.Router();
const staff = [authenticate, authorize('owner', 'admin', 'kitchen')];
const fail = (res, status, message) =>
    res.status(status).json({ success: false, error: { message } });

router.get('/', staff, async (req, res) => {
    res.json({ success: true, data: await orders.findActive(req.user.restaurantId) });
});

router.patch('/:id/status', staff, validateId, async (req, res) => {
    const { status } = req.body || {};
    if (!['accepted', 'preparing', 'ready', 'completed', 'cancelled'].includes(status)) {
        return fail(res, 400, 'Invalid status');
    }
    if (status === 'cancelled' && req.user.role === 'kitchen') return fail(res, 403, 'Not allowed');

    const result = await orders.changeStatus({
        orderId: req.params.id, restaurantId: req.user.restaurantId,
        to: status, userId: req.user.id
    });
    if (result.error) {
        return fail(res, result.error, result.error === 404 ? 'Order not found' : 'Status change not allowed');
    }
    res.json({ success: true, data: result.order });
});

module.exports = router;