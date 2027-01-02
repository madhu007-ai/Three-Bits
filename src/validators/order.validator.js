const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v) => typeof v === 'string' && UUID.test(v);

function validItem(item) {
    if (!item || !isId(item.menuItemId)) return false;
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return false;
    if (item.variantId != null && !isId(item.variantId)) return false;
    const addons = item.addonIds ?? [];
    return Array.isArray(addons) && addons.length <= 10 && addons.every(isId) &&
        new Set(addons.map((id) => id.toLowerCase())).size === addons.length;
}

function validateOrder(req, res, next) {
    const { items, notes = '', idempotencyKey } = req.body || {};
    const ok = isId(idempotencyKey) && typeof notes === 'string' && notes.length <= 300 &&
        Array.isArray(items) && items.length >= 1 && items.length <= 30 && items.every(validItem);
    if (!ok) return res.status(400).json({ success: false, error: { message: 'Invalid order' } });
    next();
}

module.exports = { validateOrder };