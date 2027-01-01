const items = require('../repositories/menuItem.repository');

async function create(req, res) {
    try {
        const item = await items.create(req.user.restaurantId, req.menuItem);
        if (!item) {
            return res.status(400).json({ success: false, error: { message: 'Category not found' } });
        }
        res.status(201).json({ success: true, data: item });
    } catch (error) {
        if (error.code !== '23505') throw error;
        res.status(409).json({ success: false, error: { message: 'Item already exists' } });
    }
}

async function list(req, res) {
    res.json({ success: true, data: await items.findAll(req.user.restaurantId) });
}

module.exports = { create, list };