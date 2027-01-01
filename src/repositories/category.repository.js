const pool = require('../config/db');

const COLUMNS = 'id, name, display_order AS "displayOrder"';

async function create(restaurantId, { name, displayOrder }) {
    const result = await pool.query(
        `INSERT INTO menu_categories (restaurant_id, name, display_order)
     VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
        [restaurantId, name, displayOrder]
    );
    return result.rows[0];
}

async function findAll(restaurantId) {
    const result = await pool.query(
        `SELECT ${COLUMNS} FROM menu_categories
     WHERE restaurant_id = $1 AND is_active
     ORDER BY display_order, name`,
        [restaurantId]
    );
    return result.rows;
}

module.exports = { create, findAll };