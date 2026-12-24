const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { env } = require('../config/env');
const { sendSuccess, AppError } = require('../utils/response');

function signToken(userId, role) {
  return jwt.sign({ userId, role }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
}

function sanitizeUser(row) {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone || '',
    department: row.department || 'Operations',
    role_id: row.role_id,
    role: row.role,
    role_display_name: row.role_display_name,
    is_active: Boolean(row.is_active),
    last_login_at: row.last_login_at,
    created_at: row.created_at,
  };
}

async function login(req, res) {
  const { email, password } = req.body;

  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.password_hash, u.phone, u.department,
            u.is_active, u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.email = ?
     LIMIT 1`,
    [email.toLowerCase().trim()]
  );

  if (rows.length === 0) {
    throw new AppError('Invalid email address or password.', 401);
  }

  const user = rows[0];
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email address or password.', 401);
  }

  if (!user.is_active) {
    throw new AppError('Your account has been deactivated. Please contact an administrator.', 403);
  }

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  const token = signToken(user.id, user.role);

  return sendSuccess(res, {
    message: 'Signed in successfully.',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
}

async function register(req, res) {
  const { full_name, email, password, phone, department } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
  if (existing.length > 0) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  // Self-registered accounts default to "staff" role for safety (admin assigns elevated roles)
  const [roleRows] = await pool.query('SELECT id, name, display_name FROM roles WHERE name = ? LIMIT 1', ['staff']);
  if (roleRows.length === 0) {
    throw new AppError('Default role is missing. Run "npm run db:init" to initialize roles.', 500);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role_id, phone, department, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [full_name.trim(), normalizedEmail, passwordHash, roleRows[0].id, phone || null, department || 'Operations']
  );

  const [createdRows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [result.insertId]
  );

  const user = createdRows[0];
  const token = signToken(user.id, user.role);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully.',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
}

async function getProfile(req, res) {
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [req.user.id]
  );
  if (rows.length === 0) throw new AppError('User not found.', 404);
  return sendSuccess(res, { data: sanitizeUser(rows[0]) });
}

async function updateProfile(req, res) {
  const { full_name, phone, department } = req.body;
  await pool.query(
    `UPDATE users SET full_name = ?, phone = ?, department = ? WHERE id = ?`,
    [full_name.trim(), phone || null, department || 'Operations', req.user.id]
  );

  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [req.user.id]
  );
  return sendSuccess(res, {
    message: 'Profile updated successfully.',
    data: sanitizeUser(rows[0]),
  });
}

async function changePassword(req, res) {
  const { current_password, new_password } = req.body;
  const [rows] = await pool.query('SELECT id, password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  if (rows.length === 0) throw new AppError('User not found.', 404);

  const valid = await bcrypt.compare(current_password, rows[0].password_hash);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const newHash = await bcrypt.hash(new_password, 12);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

  return sendSuccess(res, { message: 'Password updated successfully.' });
}

async function forgotPasswordRequest(req, res) {
  const { email } = req.body;
  // In local dev mode without an SMTP server, respond safely without leaking user existence
  return sendSuccess(res, {
    message:
      `If an account exists for ${email}, please contact your system administrator to reset the password (local SMTP email is not configured).`,
  });
}

module.exports = {
  login,
  register,
  getProfile,
  updateProfile,
  changePassword,
  forgotPasswordRequest,
};
