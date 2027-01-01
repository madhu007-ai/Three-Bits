const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validateMenuItem, validateId, validateUpdate, validateAvailability } =
    require('../validators/menuItem.validator');
const controller = require('../controllers/menuItem.controller');

const router = express.Router();

router.get('/', authenticate, controller.list);
router.post('/', authenticate, authorize('owner', 'admin'), validateMenuItem, controller.create);
const managers = authorize('owner', 'admin');

router.patch('/:id', authenticate, managers, validateId, validateUpdate, controller.update);
router.patch('/:id/availability', authenticate, authorize('owner', 'admin', 'kitchen'),
    validateId, validateAvailability, controller.setAvailability);
router.delete('/:id', authenticate, managers, validateId, controller.remove);
module.exports = router;