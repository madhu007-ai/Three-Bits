const authService = require('../services/auth.service');

async function login(req, res) {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
        return res.status(400).json({ success: false, error: { message: 'Email and password are required' } });
    }
    const data = await authService.login(email, password);
    if (!data) {
        return res.status(401).json({ success: false, error: { message: 'Invalid email or password' } });
    }
    res.json({ success: true, data });
}

module.exports = { login };