const pool = require('../config/db');

async function findByEmail(email) {
    const result = await pool.query(
        `SELECT u.id, u.restaurant_id, u.full_name, u.password_hash, u.is_active, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1`,
        [email]
    );
    return result.rows[0];
}
async function findById(id) {
    const result = await pool.query(
        `SELECT u.id, u.restaurant_id, u.full_name, u.is_active, r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1`,
        [id]
    );
    return result.rows[0];
}
module.exports = { findByEmail, findById };