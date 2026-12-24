const { pool } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');

async function listCategories(req, res) {
  const { search = '' } = req.query;
  const params = [];
  let where = '';

  if (search.trim()) {
    where = 'WHERE c.name LIKE ? OR c.code LIKE ? OR c.description LIKE ?';
    const like = `%${search.trim()}%`;
    params.push(like, like, like);
  }

  const [rows] = await pool.query(
    `SELECT c.id, c.name, c.code, c.description, c.created_at, c.updated_at,
            COUNT(DISTINCT p.id) AS product_count,
            COALESCE(SUM(i.quantity), 0) AS total_stock
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     LEFT JOIN inventory i ON i.product_id = p.id
     ${where}
     GROUP BY c.id, c.name, c.code, c.description, c.created_at, c.updated_at
     ORDER BY c.name ASC`,
    params
  );

  return sendSuccess(res, { data: rows });
}

async function getCategory(req, res) {
  const { id } = req.params;
  const [rows] = await pool.query(
    `SELECT c.*, COUNT(DISTINCT p.id) AS product_count,
            COALESCE(SUM(i.quantity), 0) AS total_stock
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     LEFT JOIN inventory i ON i.product_id = p.id
     WHERE c.id = ?
     GROUP BY c.id`,
    [id]
  );
  if (rows.length === 0) throw new AppError('Category not found.', 404);

  const [products] = await pool.query(
    `SELECT p.id, p.name, p.sku, p.unit_price, p.status,
            COALESCE(SUM(i.quantity), 0) AS total_quantity
     FROM products p
     LEFT JOIN inventory i ON i.product_id = p.id
     WHERE p.category_id = ?
     GROUP BY p.id
     ORDER BY p.name ASC`,
    [id]
  );

  return sendSuccess(res, { data: { ...rows[0], products } });
}

async function createCategory(req, res) {
  const { name, code, description } = req.body;
  const [result] = await pool.query(
    'INSERT INTO categories (name, code, description) VALUES (?, ?, ?)',
    [name.trim(), code.trim().toUpperCase(), description || null]
  );
  const [created] = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully.',
    data: { ...created[0], product_count: 0, total_stock: 0 },
  });
}

async function updateCategory(req, res) {
  const { id } = req.params;
  const { name, code, description } = req.body;
  const [existing] = await pool.query('SELECT id FROM categories WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Category not found.', 404);

  await pool.query(
    'UPDATE categories SET name = ?, code = ?, description = ? WHERE id = ?',
    [name.trim(), code.trim().toUpperCase(), description || null, id]
  );
  const [updated] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Category updated successfully.', data: updated[0] });
}

async function deleteCategory(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id, name FROM categories WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Category not found.', 404);

  const [[{ count }]] = await pool.query(
    'SELECT COUNT(*) AS count FROM products WHERE category_id = ?',
    [id]
  );
  if (count > 0) {
    throw new AppError(
      `Cannot delete "${existing[0].name}" because ${count} product(s) are assigned to it. Reassign those products first.`,
      409
    );
  }

  await pool.query('DELETE FROM categories WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Category deleted successfully.' });
}

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
