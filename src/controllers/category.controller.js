const service = require('../services/category.service');

async function create(req, res) {
    const category = await service.create(req.user.restaurantId, req.category);
    if (!category) {
        return res.status(409).json({ success: false, error: { message: 'Category already exists' } });
    }
    res.status(201).json({ success: true, data: category });
}

async function list(req, res) {
    const data = await service.findAll(req.user.restaurantId);
    res.json({ success: true, data });
}

module.exports = { create, list };