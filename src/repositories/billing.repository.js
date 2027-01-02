const pool = require('../config/db');

const COLUMNS = `id, bill_number AS "billNumber", subtotal, discount_name AS "discountName",
  discount_amount AS "discountAmount", total, vat_rate AS "vatRate",
  taxable_amount AS "taxableAmount", vat_amount AS "vatAmount", status`;

const one = async (db, sql, values) => (await db.query(sql, values)).rows[0];
const reject = (message) => Object.assign(new Error(message), { expose: true });

const setVat = (restaurantId, rate) => one(pool,
    `INSERT INTO restaurant_settings VALUES ($1, $2)
   ON CONFLICT (restaurant_id) DO UPDATE SET vat_rate = EXCLUDED.vat_rate
   RETURNING vat_rate AS "vatRate"`, [restaurantId, rate]);

const createDiscount = (restaurantId, d) => one(pool,
    `INSERT INTO discounts (restaurant_id, name, type, value, min_bill_amount, starts_at, ends_at)
   VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, type, value`,
    [restaurantId, d.name, d.type, d.value, d.minBillAmount ?? 0, d.startsAt, d.endsAt]);

async function findUnbilled(restaurantId) {
    const result = await pool.query(
        `SELECT s.id AS "tableSessionId", t.table_number AS "tableNumber", SUM(o.subtotal) AS amount
     FROM orders o
     JOIN table_sessions s ON s.id = o.table_session_id
     JOIN restaurant_tables t ON t.id = s.table_id
     WHERE o.restaurant_id = $1 AND o.status <> 'cancelled'
       AND NOT EXISTS (SELECT 1 FROM bills b
         WHERE b.table_session_id = s.id AND b.status <> 'void')
     GROUP BY s.id, t.table_number`, [restaurantId]);
    return result.rows;
}

async function create(restaurantId, sessionId) {
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        const session = await one(db,
            'SELECT id FROM table_sessions WHERE id = $1 AND restaurant_id = $2 FOR UPDATE',
            [sessionId, restaurantId]);
        if (!session) throw reject('Table session not found');

        const settings = await one(db,
            'SELECT vat_rate FROM restaurant_settings WHERE restaurant_id = $1', [restaurantId]);
        if (!settings) throw reject('The owner must set the VAT rate first');

        const orders = await one(db,
            `SELECT SUM(subtotal) FILTER (WHERE status = 'completed') AS subtotal,
         COUNT(*) FILTER (WHERE status NOT IN ('completed', 'cancelled'))::int AS unfinished
       FROM orders WHERE table_session_id = $1`, [sessionId]);
        if (orders.unfinished > 0) throw reject('Some orders are not finished');
        if (!orders.subtotal) throw reject('Nothing to bill');

        const discount = await one(db,
            `SELECT id, name, LEAST($2::numeric, ROUND(CASE WHEN type = 'percentage'
           THEN $2::numeric * value / 100 ELSE value END, 2)) AS amount
       FROM discounts
       WHERE restaurant_id = $1 AND is_active AND min_bill_amount <= $2::numeric
         AND (starts_at IS NULL OR starts_at <= now())
         AND (ends_at IS NULL OR ends_at >= now())
       ORDER BY amount DESC LIMIT 1`, [restaurantId, orders.subtotal]);

        const number = await one(db,
            `UPDATE restaurants SET last_bill_number = last_bill_number + 1
       WHERE id = $1 RETURNING last_bill_number`, [restaurantId]);

        const bill = await one(db,
            `INSERT INTO bills (restaurant_id, table_session_id, bill_number, subtotal, discount_id,
         discount_name, discount_amount, total, vat_rate, taxable_amount, vat_amount)
       SELECT $1, $2, $3, $4::numeric, $5, $6, $7::numeric, total, $8::numeric,
         total - vat, vat
       FROM (SELECT $4::numeric - $7::numeric AS total,
         ROUND(($4::numeric - $7::numeric) * $8::numeric / (100 + $8::numeric), 2) AS vat) x
       RETURNING ${COLUMNS}`,
            [restaurantId, sessionId, number.last_bill_number, orders.subtotal, discount?.id,
                discount?.name, discount?.amount ?? 0, settings.vat_rate]);

        await db.query('COMMIT');
        return bill;
    } catch (error) {
        await db.query('ROLLBACK');
        throw error;
    } finally {
        db.release();
    }
}

const voidBill = (restaurantId, id) => one(pool,
    `UPDATE bills SET status = 'void', updated_at = now()
   WHERE restaurant_id = $1 AND id = $2 AND status = 'unpaid' RETURNING ${COLUMNS}`,
    [restaurantId, id]);

const findBySession = (sessionId) => one(pool,
    `SELECT ${COLUMNS} FROM bills WHERE table_session_id = $1 AND status <> 'void'`, [sessionId]);

module.exports = { setVat, createDiscount, findUnbilled, create, voidBill, findBySession };