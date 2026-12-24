const { sendError } = require('../utils/response');
const { formatDbError } = require('../config/db');
const { env } = require('../config/env');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Operational application error
  if (err.isOperational) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors,
    });
  }

  // Zod validation error
  if (err.name === 'ZodError') {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, {
      statusCode: 400,
      message: errors[0]?.message || 'Validation failed.',
      errors,
    });
  }

  // Common MySQL errors
  if (err.code === 'ER_DUP_ENTRY') {
    const match = err.sqlMessage?.match(/for key '([^']+)'/);
    const keyName = match ? match[1] : 'field';
    return sendError(res, {
      statusCode: 409,
      message: `A record with the same value already exists (${keyName}).`,
    });
  }

  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
    return sendError(res, {
      statusCode: 409,
      message: 'This record cannot be deleted because it is referenced by other data.',
    });
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    return sendError(res, {
      statusCode: 400,
      message: 'Referenced record does not exist.',
    });
  }

  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return sendError(res, {
      statusCode: 400,
      message: 'Operation violates a data integrity constraint (e.g. negative stock is not allowed).',
    });
  }

  if (['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ENOTFOUND', 'ETIMEDOUT'].includes(err.code)) {
    return sendError(res, {
      statusCode: 503,
      message: formatDbError(err),
    });
  }

  // Malformed JSON body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Invalid JSON payload in request body.',
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('[Unhandled Error]', err);
  }

  return sendError(res, {
    statusCode: err.statusCode || 500,
    message: env.nodeEnv === 'production' ? 'Internal server error.' : err.message || 'Internal server error.',
  });
}

module.exports = { notFoundHandler, errorHandler };
