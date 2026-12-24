const express = require('express');
const controller = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { addInventorySchema, updateInventorySchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listInventory));
router.post('/', authorize('admin', 'warehouse_manager', 'staff'), validate(addInventorySchema), asyncHandler(controller.addInventory));
router.put('/:id', authorize('admin', 'warehouse_manager', 'staff'), validate(updateInventorySchema), asyncHandler(controller.updateInventory));
router.delete('/:id', authorize('admin', 'warehouse_manager'), asyncHandler(controller.deleteInventory));

module.exports = router;
