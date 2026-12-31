const fs = require('node:fs');
const path = require('node:path');
const pool = require('../src/config/db');

async function migrate() {
    const client = await pool.connect();
    const dir = path.join(__dirname, 'migrations');
    try {
        await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
        const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

        for (const file of files) {
            const done = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file]);
            if (done.rowCount > 0) continue;

            await client.query('BEGIN');
            await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
            await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
            await client.query('COMMIT');
            console.log(`Applied ${file}`);
        }
        console.log('Database is up to date');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', error.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();