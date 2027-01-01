const pool = require('../config/db');

const COLUMNS = `id, category_id AS "categoryId", name, description, price,
  is_available AS "isAvailable"`;

async function create(restaurantId, { categoryId, name, price, description }) {
    const result = await pool.query(
        `INSERT INTO menu_items (restaurant_id, category_id, name, price, description)
     SELECT restaurant_id, id, $3, $4, $5 FROM menu_categories
     WHERE restaurant_id = $1 AND id = $2 AND is_active
     RETURNING ${COLUMNS}`,
        [restaurantId, categoryId, name, price, description]
    );
    return result.rows[0];
}

async function findAll(restaurantId) {
    const result = await pool.query(
        `SELECT ${COLUMNS} FROM menu_items
     WHERE restaurant_id = $1 AND is_active ORDER BY name`,
        [restaurantId]
    );
    return result.rows;
}

module.exports = { create, findAll };