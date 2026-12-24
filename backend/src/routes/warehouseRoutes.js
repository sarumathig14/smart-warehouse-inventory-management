const express = require('express');
const controller = require('../controllers/warehouseController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { warehouseSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listWarehouses));
router.get('/:id', asyncHandler(controller.getWarehouse));
router.post('/', authorize('admin', 'warehouse_manager'), validate(warehouseSchema), asyncHandler(controller.createWarehouse));
router.put('/:id', authorize('admin', 'warehouse_manager'), validate(warehouseSchema), asyncHandler(controller.updateWarehouse));
router.delete('/:id', authorize('admin'), asyncHandler(controller.deleteWarehouse));

module.exports = router;
