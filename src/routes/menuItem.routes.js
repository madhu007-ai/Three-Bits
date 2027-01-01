const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateMenuItem } = require('../validators/menuItem.validator');
const controller = require('../controllers/menuItem.controller');

const router = express.Router();

router.get('/', authenticate, controller.list);
router.post('/', authenticate, authorize('owner', 'admin'), validateMenuItem, controller.create);

module.exports = router;