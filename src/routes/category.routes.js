const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateCategory } = require('../validators/category.validator');
const controller = require('../controllers/category.controller');

const router = express.Router();

router.get('/', authenticate, controller.list);
router.post('/', authenticate, authorize('owner', 'admin'), validateCategory, controller.create);

module.exports = router;