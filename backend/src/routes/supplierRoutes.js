const express = require('express');
const controller = require('../controllers/supplierController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { supplierSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listSuppliers));
router.get('/:id', asyncHandler(controller.getSupplier));
router.post('/', authorize('admin', 'warehouse_manager'), validate(supplierSchema), asyncHandler(controller.createSupplier));
router.put('/:id', authorize('admin', 'warehouse_manager'), validate(supplierSchema), asyncHandler(controller.updateSupplier));
router.delete('/:id', authorize('admin', 'warehouse_manager'), asyncHandler(controller.deleteSupplier));

module.exports = router;
