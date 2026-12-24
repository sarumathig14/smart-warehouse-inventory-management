const express = require('express');
const controller = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');
const {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
} = require('../utils/schemas');

const router = express.Router();

router.post('/login', validate(loginSchema), asyncHandler(controller.login));
router.post('/register', validate(registerSchema), asyncHandler(controller.register));
router.post('/forgot-password', validate(forgotPasswordSchema), asyncHandler(controller.forgotPasswordRequest));

router.get('/me', authenticate, asyncHandler(controller.getProfile));
router.put('/profile', authenticate, validate(updateProfileSchema), asyncHandler(controller.updateProfile));
router.put('/change-password', authenticate, validate(changePasswordSchema), asyncHandler(controller.changePassword));

module.exports = router;
