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
async function update(restaurantId, userId, id, { name, price, description }) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const old = await client.query(
            'SELECT price FROM menu_items WHERE id = $1 AND restaurant_id = $2 AND is_active FOR UPDATE',
            [id, restaurantId]
        );
        if (old.rowCount === 0) {
            await client.query('ROLLBACK');
            return null;
        }
        const result = await client.query(
            `UPDATE menu_items SET name = COALESCE($2, name), price = COALESCE($3, price),
         description = COALESCE($4, description), updated_at = now()
       WHERE id = $1 RETURNING ${COLUMNS}`,
            [id, name, price, description]
        );
        const item = result.rows[0];
        if (item.price !== old.rows[0].price) {
            await client.query(
                `INSERT INTO audit_logs (restaurant_id, user_id, action, entity_id, old_value, new_value)
         VALUES ($1, $2, 'menu_item.price_changed', $3, $4, $5)`,
                [restaurantId, userId, id, old.rows[0].price, item.price]
            );
        }
        await client.query('COMMIT');
        return item;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function setAvailability(restaurantId, id, isAvailable) {
    const result = await pool.query(
        `UPDATE menu_items SET is_available = $3, updated_at = now()
     WHERE restaurant_id = $1 AND id = $2 AND is_active RETURNING ${COLUMNS}`,
        [restaurantId, id, isAvailable]
    );
    return result.rows[0];
}

async function deactivate(restaurantId, id) {
    const result = await pool.query(
        `UPDATE menu_items SET is_active = FALSE, updated_at = now()
     WHERE restaurant_id = $1 AND id = $2 AND is_active RETURNING id`,
        [restaurantId, id]
    );
    return result.rows[0];
}

module.exports = { create, findAll, update, setAvailability, deactivate };