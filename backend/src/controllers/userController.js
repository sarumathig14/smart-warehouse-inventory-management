const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');

async function listRoles(req, res) {
  const [rows] = await pool.query('SELECT id, name, display_name, description FROM roles ORDER BY id ASC');
  return sendSuccess(res, { data: rows });
}

async function listUsers(req, res) {
  const { search = '', role_id = '', status = '' } = req.query;
  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.department LIKE ?)');
    params.push(like, like, like);
  }
  if (role_id) {
    clauses.push('u.role_id = ?');
    params.push(Number(role_id));
  }
  if (status === 'active') {
    clauses.push('u.is_active = 1');
  } else if (status === 'inactive') {
    clauses.push('u.is_active = 0');
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     ${where}
     ORDER BY u.created_at DESC`,
    params
  );

  return sendSuccess(res, {
    data: rows.map((u) => ({ ...u, is_active: Boolean(u.is_active) })),
  });
}

async function createUser(req, res) {
  const { full_name, email, password, role_id, phone, department, is_active } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const [dup] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
  if (dup.length > 0) throw new AppError('A user with this email already exists.', 409);

  const [role] = await pool.query('SELECT id FROM roles WHERE id = ? LIMIT 1', [role_id]);
  if (role.length === 0) throw new AppError('Selected role does not exist.', 404);

  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role_id, phone, department, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      full_name.trim(),
      normalizedEmail,
      passwordHash,
      role_id,
      phone || null,
      department || 'Operations',
      is_active === false ? 0 : 1,
    ]
  );

  const [created] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [result.insertId]
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: 'User created successfully.',
    data: { ...created[0], is_active: Boolean(created[0].is_active) },
  });
}

async function updateUser(req, res) {
  const { id } = req.params;
  const { full_name, email, password, role_id, phone, department, is_active } = req.body;

  const [existingRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [id]);
  if (existingRows.length === 0) throw new AppError('User not found.', 404);

  if (Number(id) === req.user.id && is_active === false) {
    throw new AppError('You cannot deactivate your own administrator account.', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const [dup] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1', [normalizedEmail, id]);
  if (dup.length > 0) throw new AppError('Another user already uses this email address.', 409);

  if (password && password.trim().length > 0) {
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      `UPDATE users SET full_name = ?, email = ?, password_hash = ?, role_id = ?,
       phone = ?, department = ?, is_active = ? WHERE id = ?`,
      [full_name.trim(), normalizedEmail, hash, role_id, phone || null, department || 'Operations', is_active ? 1 : 0, id]
    );
  } else {
    await pool.query(
      `UPDATE users SET full_name = ?, email = ?, role_id = ?,
       phone = ?, department = ?, is_active = ? WHERE id = ?`,
      [full_name.trim(), normalizedEmail, role_id, phone || null, department || 'Operations', is_active ? 1 : 0, id]
    );
  }

  const [updated] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.department, u.is_active,
            u.last_login_at, u.created_at, u.role_id,
            r.name AS role, r.display_name AS role_display_name
     FROM users u INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [id]
  );

  return sendSuccess(res, {
    message: 'User updated successfully.',
    data: { ...updated[0], is_active: Boolean(updated[0].is_active) },
  });
}

module.exports = { listRoles, listUsers, createUser, updateUser };
