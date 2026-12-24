const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { pool } = require('../config/db');
const { sendError } = require('../utils/response');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, {
        statusCode: 401,
        message: 'Authentication required. Please sign in.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendError(res, { statusCode: 401, message: 'Invalid authentication token.' });
    }

    const decoded = jwt.verify(token, env.jwt.secret);

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
              u.role_id, r.name AS role, r.display_name AS role_display_name
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
       LIMIT 1`,
      [decoded.userId]
    );

    if (rows.length === 0) {
      return sendError(res, { statusCode: 401, message: 'User account not found.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return sendError(res, {
        statusCode: 403,
        message: 'Your account has been deactivated. Contact an administrator.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, { statusCode: 401, message: 'Session expired. Please sign in again.' });
    }
    if (err.name === 'JsonWebTokenError') {
      return sendError(res, { statusCode: 401, message: 'Invalid authentication token.' });
    }
    next(err);
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, { statusCode: 401, message: 'Authentication required.' });
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return sendError(res, {
        statusCode: 403,
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
