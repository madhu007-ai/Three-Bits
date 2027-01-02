const crypto = require('node:crypto');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

let auth, momo, half, achar, otherItem;

const id = async (sql, values) => (await pool.query(`${sql} RETURNING id`, values)).rows[0].id;
const countOrders = async () =>
    (await pool.query('SELECT count(*)::int AS n FROM orders')).rows[0].n;

async function makeRestaurant(name) {
    const rid = await id('INSERT INTO restaurants (name, address) VALUES ($1, $2)', [name, 'Test']);
    const category = await id(
        'INSERT INTO menu_categories (restaurant_id, name) VALUES ($1, $2)', [rid, 'Momo']);
    const item = await id(
        'INSERT INTO menu_items (restaurant_id, category_id, name, price) VALUES ($1, $2, $3, 200)',
        [rid, category, 'Chicken Momo']);
    return { rid, item };
}

const order = (items, key = crypto.randomUUID()) =>
    request(app).post('/api/v1/customer/orders').set(auth).send({ idempotencyKey: key, items });

beforeAll(async () => {
    const db = (await pool.query('SELECT current_database() AS name')).rows[0].name;
    if (!db.endsWith('_test')) throw new Error('Tests must use a _test database');
    await pool.query('TRUNCATE restaurants CASCADE');

    const mine = await makeRestaurant('Mine');
    otherItem = (await makeRestaurant('Other')).item;
    momo = mine.item;
    half = await id(
        `INSERT INTO menu_item_variants (restaurant_id, menu_item_id, name, price)
     VALUES ($1, $2, 'Half', 110)`, [mine.rid, momo]);
    achar = await id(
        `INSERT INTO addons (restaurant_id, name, price) VALUES ($1, 'Achar', 30)`, [mine.rid]);
    await pool.query('INSERT INTO menu_item_addons VALUES ($1, $2, $3)', [mine.rid, momo, achar]);

    const qrToken = crypto.randomBytes(32).toString('hex');
    await pool.query(
        `INSERT INTO restaurant_tables (restaurant_id, table_number, qr_token) VALUES ($1, '1', $2)`,
        [mine.rid, qrToken]);
    const res = await request(app).post('/api/v1/customer/sessions').send({ qrToken });
    auth = { Authorization: `Bearer ${res.body.data.token}` };
});

afterAll(() => pool.end());

const line = () => ({ menuItemId: momo, variantId: half, addonIds: [achar], quantity: 2 });

test('calculates the price on the server', async () => {
    const res = await order([{ ...line(), price: 1 }]);
    expect(res.status).toBe(201);
    expect(res.body.data.subtotal).toBe('280.00');
});

test('does not create a duplicate order', async () => {
    const key = crypto.randomUUID();
    const first = await order([line()], key);
    const before = await countOrders();
    const second = await order([line()], key);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(await countOrders()).toBe(before);
});

test('saves nothing if one item is invalid', async () => {
    const before = await countOrders();
    const res = await order([line(), { menuItemId: momo, quantity: 1 }]);
    expect(res.status).toBe(409);
    expect(await countOrders()).toBe(before);
});

test('rejects an item from another restaurant', async () => {
    const res = await order([{ menuItemId: otherItem, quantity: 1 }]);
    expect(res.status).toBe(409);
});

test('rejects a zero quantity', async () => {
    const res = await order([{ ...line(), quantity: 0 }]);
    expect(res.status).toBe(400);
});

test('requires a table session', async () => {
    const res = await request(app).post('/api/v1/customer/orders').send({});
    expect(res.status).toBe(401);
});