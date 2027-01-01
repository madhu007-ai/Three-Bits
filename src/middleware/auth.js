const jwt = require('jsonwebtoken');
const users = require('../repositories/user.repository');

function fail(res, status, message) {
    return res.status(status).json({ success: false, error: { message } });
}

async function authenticate(req, res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return fail(res, 401, 'Login required');

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return fail(res, 401, 'Invalid or expired token');
    }

    const user = await users.findById(payload.sub);
    if (!user || !user.is_active) return fail(res, 401, 'Account unavailable');

    req.user = { id: user.id, restaurantId: user.restaurant_id, role: user.role, fullName: user.full_name };
    next();
}

const authorize = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return fail(res, 403, 'Not allowed');
    next();
};

module.exports = { authenticate, authorize };