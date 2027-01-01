const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateId } = require('../validators/menuItem.validator');
const controller = require('../controllers/table.controller');

const router = express.Router();
const managers = authorize('owner', 'admin');

router.get('/', authenticate, controller.list);
router.post('/', authenticate, managers, controller.create);
router.get('/:id/qr', authenticate, managers, validateId, controller.qr);
router.post('/:id/qr/regenerate', authenticate, managers, validateId, controller.regenerate);

module.exports = router;