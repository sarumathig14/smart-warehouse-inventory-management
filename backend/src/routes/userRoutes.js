const express = require('express');
const controller = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const { createUserSchema, updateUserSchema } = require('../utils/schemas');

const router = express.Router();
router.use(authenticate);

router.get('/roles', authorize('admin'), asyncHandler(controller.listRoles));
router.get('/', authorize('admin'), asyncHandler(controller.listUsers));
router.post('/', authorize('admin'), validate(createUserSchema), asyncHandler(controller.createUser));
router.put('/:id', authorize('admin'), validate(updateUserSchema), asyncHandler(controller.updateUser));

module.exports = router;
