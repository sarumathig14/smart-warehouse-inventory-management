const express = require('express');
const controller = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { categorySchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/', asyncHandler(controller.listCategories));
router.get('/:id', asyncHandler(controller.getCategory));
router.post('/', authorize('admin', 'warehouse_manager'), validate(categorySchema), asyncHandler(controller.createCategory));
router.put('/:id', authorize('admin', 'warehouse_manager'), validate(categorySchema), asyncHandler(controller.updateCategory));
router.delete('/:id', authorize('admin', 'warehouse_manager'), asyncHandler(controller.deleteCategory));

module.exports = router;
