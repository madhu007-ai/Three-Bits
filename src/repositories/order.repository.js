const pool = require('../config/db');
const { publishOrder } = require('../sockets');

const COLUMNS = 'id, order_number AS "orderNumber", status, subtotal, notes';

const ALLOWED_FROM = {
    accepted: ['pending'],
    preparing: ['accepted'],
    ready: ['preparing'],
    completed: ['ready'],
    cancelled: ['pending', 'accepted', 'preparing']
};

function reject(message) {
    const error = new Error(message);
    error.expose = true;
    return error;
}

async function addItem(db, restaurantId, orderId, line) {
    const item = (await db.query(
        `SELECT i.name, i.price,
       EXISTS (SELECT 1 FROM menu_item_variants v WHERE v.menu_item_id = i.id) AS "hasVariants"
     FROM menu_items i JOIN menu_categories c ON c.id = i.category_id
     WHERE i.id = $1 AND i.restaurant_id = $2
       AND i.is_active AND i.is_available AND c.is_active`,
        [line.menuItemId, restaurantId]
    )).rows[0];
    if (!item) throw reject('An item is not available');

    let variant = null;
    if (item.hasVariants || line.variantId) {
        variant = (await db.query(
            `SELECT id, name, price FROM menu_item_variants
       WHERE id = $1 AND menu_item_id = $2 AND is_available`,
            [line.variantId, line.menuItemId]
        )).rows[0];
        if (!variant) throw reject(`Choose an available option for ${item.name}`);
    }

    const addonIds = line.addonIds ?? [];
    const addons = (await db.query(
        `SELECT a.id, a.name, a.price FROM menu_item_addons m JOIN addons a ON a.id = m.addon_id
     WHERE m.menu_item_id = $1 AND a.id = ANY($2::uuid[]) AND a.is_active AND a.is_available`,
        [line.menuItemId, addonIds]
    )).rows;
    if (addons.length !== addonIds.length) throw reject('An add-on is not available');

    const saved = await db.query(
        `INSERT INTO order_items
       (order_id, menu_item_id, variant_id, item_name, variant_name, unit_price, quantity)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [orderId, line.menuItemId, variant?.id, item.name, variant?.name,
            variant ? variant.price : item.price, line.quantity]
    );
    for (const addon of addons) {
        await db.query(
            `INSERT INTO order_item_addons (order_item_id, addon_id, addon_name, unit_price)
       VALUES ($1, $2, $3, $4)`,
            [saved.rows[0].id, addon.id, addon.name, addon.price]
        );
    }
}

async function create(session, { items, notes = '', idempotencyKey }) {
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        const open = await db.query(
            `SELECT 1 FROM table_sessions
       WHERE id = $1 AND status = 'open' AND expires_at > now() FOR UPDATE`,
            [session.id]
        );
        if (open.rowCount === 0) throw reject('Please scan the QR code again');

        const repeat = await db.query(
            `SELECT ${COLUMNS} FROM orders WHERE table_session_id = $1 AND idempotency_key = $2`,
            [session.id, idempotencyKey]
        );
        if (repeat.rowCount > 0) {
            await db.query('COMMIT');
            return repeat.rows[0];
        }
        const billed = await db.query(
            `SELECT 1 FROM bills WHERE table_session_id = $1 AND status <> 'void'`, [session.id]);
        if (billed.rowCount > 0) throw reject('The bill is already prepared. Please ask staff');
        const number = await db.query(
            `UPDATE restaurants SET last_order_number = last_order_number + 1
       WHERE id = $1 RETURNING last_order_number`,
            [session.restaurant_id]
        );
        const order = await db.query(
            `INSERT INTO orders (restaurant_id, table_session_id, order_number, idempotency_key, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [session.restaurant_id, session.id, number.rows[0].last_order_number, idempotencyKey, notes]
        );
        const orderId = order.rows[0].id;
        for (const line of items) await addItem(db, session.restaurant_id, orderId, line);

        const total = await db.query(
            `UPDATE orders SET subtotal = (
         SELECT SUM((i.unit_price + COALESCE((SELECT SUM(a.unit_price)
           FROM order_item_addons a WHERE a.order_item_id = i.id), 0)) * i.quantity)
         FROM order_items i WHERE i.order_id = $1)
       WHERE id = $1 RETURNING ${COLUMNS}`,
            [orderId]
        );
        await db.query(
            `INSERT INTO order_status_history (order_id, to_status) VALUES ($1, 'pending')`,
            [orderId]
        );
        await db.query('COMMIT');
        publishOrder('order:created', session.restaurant_id, session.id, total.rows[0]);
        return total.rows[0];
    } catch (error) {
        await db.query('ROLLBACK');
        throw error;
    } finally {
        db.release();
    }
}

async function findBySession(sessionId) {
    const result = await pool.query(
        `SELECT ${COLUMNS} FROM orders WHERE table_session_id = $1 ORDER BY created_at`,
        [sessionId]
    );
    return result.rows;
}

async function findActive(restaurantId) {
    const result = await pool.query(
        `SELECT o.id, o.order_number AS "orderNumber", t.table_number AS "tableNumber",
       o.status, o.notes,
       floor(extract(epoch FROM now() - o.created_at) / 60)::int AS "waitingMinutes",
       (SELECT json_agg(json_build_object('name', i.item_name, 'variant', i.variant_name,
           'quantity', i.quantity, 'addons',
           ARRAY(SELECT a.addon_name FROM order_item_addons a WHERE a.order_item_id = i.id)))
        FROM order_items i WHERE i.order_id = o.id) AS items
     FROM orders o
     JOIN table_sessions s ON s.id = o.table_session_id
     JOIN restaurant_tables t ON t.id = s.table_id
     WHERE o.restaurant_id = $1 AND o.status IN ('pending','accepted','preparing','ready')
     ORDER BY o.created_at`,
        [restaurantId]
    );
    return result.rows;
}

async function changeStatus({ orderId, restaurantId, to, userId = null,
    sessionId = null, allowedFrom = ALLOWED_FROM[to] }) {
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        const found = await db.query(
            `SELECT status, table_session_id FROM orders WHERE id = $1 AND restaurant_id = $2
         AND ($3::uuid IS NULL OR table_session_id = $3) FOR UPDATE`,
            [orderId, restaurantId, sessionId]
        );
        const from = found.rows[0]?.status;
        if (!from || !allowedFrom.includes(from)) {
            await db.query('ROLLBACK');
            return { error: from ? 409 : 404 };
        }
        const result = await db.query(
            `UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING ${COLUMNS}`,
            [orderId, to]
        );
        await db.query(
            `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
       VALUES ($1, $2, $3, $4)`,
            [orderId, from, to, userId]
        );
        await db.query('COMMIT');
        publishOrder(`order:${to}`, restaurantId, found.rows[0].table_session_id, result.rows[0]);
        return { order: result.rows[0] };
    } catch (error) {
        await db.query('ROLLBACK');
        throw error;
    } finally {
        db.release();
    }
}

module.exports = { create, findBySession, findActive, changeStatus };