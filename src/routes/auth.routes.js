const express = require('express');
const rateLimit = require('express-rate-limit');
const { login } = require('../controllers/auth.controller');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

router.post('/login', limiter, login);

module.exports = router;