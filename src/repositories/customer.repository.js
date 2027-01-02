const pool = require('../config/db');

async function openSession(qrToken) {
    const found = await pool.query(
        `SELECT id, restaurant_id, table_number FROM restaurant_tables
     WHERE qr_token = $1 AND is_active`,
        [qrToken]
    );
    const table = found.rows[0];
    if (!table) return null;

    await pool.query(
        `UPDATE table_sessions SET status = 'closed', closed_at = now()
     WHERE table_id = $1 AND status = 'open' AND expires_at < now()`,
        [table.id]
    );
    const session = await pool.query(
        `INSERT INTO table_sessions (restaurant_id, table_id) VALUES ($1, $2)
     ON CONFLICT (table_id) WHERE status = 'open'
     DO UPDATE SET table_id = EXCLUDED.table_id
     RETURNING id`,
        [table.restaurant_id, table.id]
    );
    return { sessionId: session.rows[0].id, tableNumber: table.table_number };
}

async function findOpenSession(id) {
    const result = await pool.query(
        `SELECT id, restaurant_id FROM table_sessions
     WHERE id = $1 AND status = 'open' AND expires_at > now()`,
        [id]
    );
    return result.rows[0];
}

async function findMenu(restaurantId) {
    const result = await pool.query(
        `SELECT i.id, c.name AS category, i.name, i.description, i.price,
      i.is_available AS "isAvailable",
COALESCE((SELECT json_agg(json_build_object('id', v.id, 'name', v.name,
    'price', v.price::text, 'isAvailable', v.is_available) ORDER BY v.price)
  FROM menu_item_variants v WHERE v.menu_item_id = i.id), '[]') AS variants,
COALESCE((SELECT json_agg(json_build_object('id', a.id, 'name', a.name,
    'price', a.price::text, 'isAvailable', a.is_available) ORDER BY a.name)
  FROM menu_item_addons m JOIN addons a ON a.id = m.addon_id
  WHERE m.menu_item_id = i.id AND a.is_active), '[]') AS addons
     FROM menu_items i JOIN menu_categories c ON c.id = i.category_id
     WHERE i.restaurant_id = $1 AND i.is_active AND c.is_active
     ORDER BY c.display_order, c.name, i.name`,
        [restaurantId]
    );
    return result.rows;
}

module.exports = { openSession, findOpenSession, findMenu };