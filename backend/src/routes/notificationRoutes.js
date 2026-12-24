const express = require('express');
const controller = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listNotifications));
router.patch('/read-all', asyncHandler(controller.markAllAsRead));
router.patch('/:id/read', asyncHandler(controller.markAsRead));

module.exports = router;
