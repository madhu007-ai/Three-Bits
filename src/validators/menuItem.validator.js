const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateMenuItem(req, res, next) {
    const { categoryId, name, price, description = '' } = req.body || {};
    const valid =
        typeof categoryId === 'string' && UUID.test(categoryId) &&
        typeof name === 'string' && name.trim() !== '' && name.trim().length <= 120 &&
        typeof price === 'number' && price >= 0 && price <= 1000000 &&
        Number(price.toFixed(2)) === price &&
        typeof description === 'string' && description.length <= 500;

    if (!valid) {
        return res.status(400).json({ success: false, error: { message: 'Invalid menu item data' } });
    }
    req.menuItem = { categoryId, name: name.trim(), price, description: description.trim() };
    next();
}

module.exports = { validateMenuItem };