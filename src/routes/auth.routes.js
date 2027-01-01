const express = require('express');
const rateLimit = require('express-rate-limit');
const { login } = require('../controllers/auth.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

router.post('/login', limiter, login);
router.get('/me', authenticate, authorize('owner', 'admin', 'kitchen'), (req, res) => {
    res.json({ success: true, data: req.user });
});

module.exports = router;