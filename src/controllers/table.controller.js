const QRCode = require('qrcode');
const tables = require('../repositories/table.repository');

const fail = (res, status, message) =>
    res.status(status).json({ success: false, error: { message } });

async function create(req, res) {
    const { tableNumber } = req.body || {};
    if (typeof tableNumber !== 'string' || !tableNumber.trim() || tableNumber.trim().length > 20) {
        return fail(res, 400, 'tableNumber is required');
    }
    try {
        const table = await tables.create(req.user.restaurantId, tableNumber.trim());
        res.status(201).json({ success: true, data: table });
    } catch (error) {
        if (error.code !== '23505') throw error;
        fail(res, 409, 'Table already exists');
    }
}

async function list(req, res) {
    res.json({ success: true, data: await tables.findAll(req.user.restaurantId) });
}

async function qr(req, res) {
    const token = await tables.findToken(req.user.restaurantId, req.params.id);
    if (!token) return fail(res, 404, 'Table not found');
    const url = `${process.env.CUSTOMER_APP_URL}/t/${token}`;
    res.json({ success: true, data: { url, image: await QRCode.toDataURL(url, { width: 400 }) } });
}

async function regenerate(req, res) {
    const table = await tables.regenerateToken(req.user.restaurantId, req.params.id);
    if (!table) return fail(res, 404, 'Table not found');
    res.json({ success: true, data: table });
}

module.exports = { create, list, qr, regenerate };