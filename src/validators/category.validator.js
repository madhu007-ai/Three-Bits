function validateCategory(req, res, next) {
    const { name, displayOrder = 0 } = req.body || {};
    const validName = typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 80;
    const validOrder = Number.isInteger(displayOrder) && displayOrder >= 0 && displayOrder <= 10000;

    if (!validName || !validOrder) {
        return res.status(400).json({ success: false, error: { message: 'Invalid name or displayOrder' } });
    }
    req.category = { name: name.trim(), displayOrder };
    next();
}

module.exports = { validateCategory };