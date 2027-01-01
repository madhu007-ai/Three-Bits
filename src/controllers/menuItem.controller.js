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
function send(res, item) {
    if (!item) return res.status(404).json({ success: false, error: { message: 'Item not found' } });
    res.json({ success: true, data: item });
}

async function update(req, res) {
    try {
        send(res, await items.update(req.user.restaurantId, req.user.id, req.params.id, req.changes));
    } catch (error) {
        if (error.code !== '23505') throw error;
        res.status(409).json({ success: false, error: { message: 'Item already exists' } });
    }
}

async function setAvailability(req, res) {
    send(res, await items.setAvailability(req.user.restaurantId, req.params.id, req.body.isAvailable));
}

async function remove(req, res) {
    send(res, await items.deactivate(req.user.restaurantId, req.params.id));
}
module.exports = { create, list, update, setAvailability, remove };