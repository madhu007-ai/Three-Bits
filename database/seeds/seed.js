const bcrypt = require('bcrypt');
const pool = require('../../src/config/db');

async function seed() {
    const { SEED_OWNER_EMAIL: email, SEED_OWNER_PASSWORD: password } = process.env;
    let client;
    try {
        if (!email || !password || password.length < 12) {
            throw new Error('Set SEED_OWNER_EMAIL and a password of 12+ characters in .env');
        }
        client = await pool.connect();
        const existing = await client.query('SELECT 1 FROM restaurants LIMIT 1');
        if (existing.rowCount > 0) {
            console.log('Already seeded');
            return;
        }
        const hash = await bcrypt.hash(password, 12);

        await client.query('BEGIN');
        const restaurant = await client.query(
            'INSERT INTO restaurants (name, address) VALUES ($1, $2) RETURNING id',
            ['Three Bits Restaurant', 'Kathmandu']
        );
        await client.query(
            `INSERT INTO users (restaurant_id, role_id, full_name, email, password_hash)
       VALUES ($1, 1, $2, $3, $4)`,
            [restaurant.rows[0].id, 'Madhu Shrestha', email.toLowerCase(), hash]
        );
        await client.query('COMMIT');
        console.log('Seeded restaurant and owner');
    } catch (error) {
        if (client) await client.query('ROLLBACK');
        console.error('Seed failed:', error.message);
        process.exitCode = 1;
    } finally {
        if (client) client.release();
        await pool.end();
    }
}

seed();