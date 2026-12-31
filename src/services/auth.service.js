const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const users = require('../repositories/user.repository');

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

async function login(email, password) {
    const user = await users.findByEmail(email.trim().toLowerCase());
    const matches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !matches || !user.is_active) return null;

    const token = jwt.sign(
        { sub: user.id, restaurantId: user.restaurant_id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );
    return { token, user: { id: user.id, fullName: user.full_name, role: user.role } };
}

module.exports = { login };