const crypto = require('node:crypto');
const pool = require('../config/db');

const COLUMNS = 'id, table_number AS "tableNumber", is_active AS "isActive"';
const newToken = () => crypto.randomBytes(32).toString('hex');

async function create(restaurantId, tableNumber) {
    const result = await pool.query(
        `INSERT INTO restaurant_tables (restaurant_id, table_number, qr_token)
     VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
        [restaurantId, tableNumber, newToken()]
    );
    return result.rows[0];
}

async function findAll(restaurantId) {
    const result = await pool.query(
        `SELECT ${COLUMNS} FROM restaurant_tables
     WHERE restaurant_id = $1 ORDER BY table_number`,
        [restaurantId]
    );
    return result.rows;
}

async function findToken(restaurantId, id) {
    const result = await pool.query(
        `SELECT qr_token FROM restaurant_tables
     WHERE restaurant_id = $1 AND id = $2 AND is_active`,
        [restaurantId, id]
    );
    return result.rows[0]?.qr_token;
}

async function regenerateToken(restaurantId, id) {
    const result = await pool.query(
        `UPDATE restaurant_tables SET qr_token = $3, updated_at = now()
     WHERE restaurant_id = $1 AND id = $2 AND is_active RETURNING ${COLUMNS}`,
        [restaurantId, id, newToken()]
    );
    return result.rows[0];
}

module.exports = { create, findAll, findToken, regenerateToken };