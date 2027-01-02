const express = require('express');
const cors = require('cors');
const pool = require('./config/db');

const app = express();

app.use(cors({ origin: (process.env.CORS_ORIGINS || '').split(',') }));
app.use(express.json());

app.get('/api/v1/health', (req, res) => {
    res.status(200).json({ success: true, data: { status: 'ok' } });
});
app.get('/api/v1/health/db', async (req, res) => {
    try {
        const result = await pool.query('SELECT current_database() AS database');
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ success: false, error: { message: 'Database unavailable' } });
    }
});
app.use('/api/v1/auth', require('./routes/auth.routes'));
app.use('/api/v1/menu-categories', require('./routes/category.routes'));
app.use('/api/v1/menu-items', require('./routes/menuItem.routes'));
app.use('/api/v1/tables', require('./routes/table.routes'));
app.use('/api/v1/customer', require('./routes/customer.routes'));
app.use('/api/v1/orders', require('./routes/order.routes'));
app.use('/api/v1', require('./routes/billing.routes'));
app.use('/api/v1', require('./routes/menuOption.routes'));
app.use((error, req, res, next) => {
    if (error.code === '23505') return res.status(409).json({ success: false, error: { message: 'Already exists' } });
    console.error(error.message);
    const status = error.status || 500;
    res.status(status).json({ success: false, error: { message: status === 500 ? 'Something went wrong' : 'Bad request' } });
});

module.exports = app;