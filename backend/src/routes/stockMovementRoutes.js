const express = require('express');
const controller = require('../controllers/stockMovementController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { stockMovementSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listMovements));
router.post('/', authorize('admin', 'warehouse_manager', 'staff'), validate(stockMovementSchema), asyncHandler(controller.createMovement));

module.exports = router;
