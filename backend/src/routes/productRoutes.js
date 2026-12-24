const express = require('express');
const controller = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { productSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listProducts));
router.get('/:id', asyncHandler(controller.getProduct));
router.post('/', authorize('admin', 'warehouse_manager'), validate(productSchema), asyncHandler(controller.createProduct));
router.put('/:id', authorize('admin', 'warehouse_manager'), validate(productSchema), asyncHandler(controller.updateProduct));
router.delete('/:id', authorize('admin', 'warehouse_manager'), asyncHandler(controller.deleteProduct));

module.exports = router;
