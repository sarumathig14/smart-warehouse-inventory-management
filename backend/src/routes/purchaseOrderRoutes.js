const express = require('express');
const controller = require('../controllers/purchaseOrderController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { createPurchaseOrderSchema, poActionSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listPurchaseOrders));
router.get('/:id', asyncHandler(controller.getPurchaseOrder));
router.post('/', authorize('admin', 'warehouse_manager'), validate(createPurchaseOrderSchema), asyncHandler(controller.createPurchaseOrder));
router.patch('/:id/status', authorize('admin', 'warehouse_manager', 'staff'), validate(poActionSchema), asyncHandler(controller.updatePurchaseOrderStatus));

module.exports = router;
