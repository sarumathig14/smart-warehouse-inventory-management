const express = require('express');
const { getReport } = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);
router.get('/', asyncHandler(getReport));

module.exports = router;
