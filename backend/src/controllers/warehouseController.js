const { pool } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');

async function listWarehouses(req, res) {
  const { search = '', status = '' } = req.query;
  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(w.name LIKE ? OR w.code LIKE ? OR w.city LIKE ? OR w.location LIKE ?)');
    params.push(like, like, like, like);
  }
  if (status) {
    clauses.push('w.status = ?');
    params.push(status);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT w.*,
            COUNT(DISTINCT i.product_id) AS product_count,
            COALESCE(SUM(i.quantity), 0) AS total_units,
            COALESCE(SUM(i.quantity * p.unit_price), 0) AS total_value,
            ROUND(LEAST(100, (COALESCE(SUM(i.quantity), 0) / NULLIF(w.capacity_units, 0)) * 100), 1) AS utilization_pct
     FROM warehouses w
     LEFT JOIN inventory i ON i.warehouse_id = w.id
     LEFT JOIN products p ON p.id = i.product_id
     ${where}
     GROUP BY w.id
     ORDER BY w.name ASC`,
    params
  );

  return sendSuccess(res, { data: rows });
}

async function getWarehouse(req, res) {
  const { id } = req.params;
  const [rows] = await pool.query(
    `SELECT w.*,
            COUNT(DISTINCT i.product_id) AS product_count,
            COALESCE(SUM(i.quantity), 0) AS total_units,
            COALESCE(SUM(i.quantity * p.unit_price), 0) AS total_value,
            ROUND(LEAST(100, (COALESCE(SUM(i.quantity), 0) / NULLIF(w.capacity_units, 0)) * 100), 1) AS utilization_pct
     FROM warehouses w
     LEFT JOIN inventory i ON i.warehouse_id = w.id
     LEFT JOIN products p ON p.id = i.product_id
     WHERE w.id = ?
     GROUP BY w.id`,
    [id]
  );
  if (rows.length === 0) throw new AppError('Warehouse not found.', 404);

  const [inventory] = await pool.query(
    `SELECT i.id, i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
            i.bin_location, i.last_restocked_at,
            p.id AS product_id, p.name AS product_name, p.sku, p.unit_price, p.unit_of_measure,
            c.name AS category_name,
            CASE
              WHEN i.quantity = 0 THEN 'out_of_stock'
              WHEN i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level) THEN 'low_stock'
              ELSE 'in_stock'
            END AS stock_status
     FROM inventory i
     INNER JOIN products p ON p.id = i.product_id
     INNER JOIN categories c ON c.id = p.category_id
     WHERE i.warehouse_id = ?
     ORDER BY p.name ASC`,
    [id]
  );

  return sendSuccess(res, { data: { ...rows[0], inventory } });
}

async function createWarehouse(req, res) {
  const { name, code, location, city, state, country, manager_name, contact_phone, capacity_units, status } = req.body;
  const [result] = await pool.query(
    `INSERT INTO warehouses
     (name, code, location, city, state, country, manager_name, contact_phone, capacity_units, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name.trim(),
      code.trim().toUpperCase(),
      location.trim(),
      city || null,
      state || null,
      country || 'India',
      manager_name || null,
      contact_phone || null,
      capacity_units,
      status || 'active',
    ]
  );
  const [created] = await pool.query('SELECT * FROM warehouses WHERE id = ?', [result.insertId]);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Warehouse created successfully.',
    data: { ...created[0], product_count: 0, total_units: 0, total_value: 0, utilization_pct: 0 },
  });
}

async function updateWarehouse(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id FROM warehouses WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Warehouse not found.', 404);

  const { name, code, location, city, state, country, manager_name, contact_phone, capacity_units, status } = req.body;
  await pool.query(
    `UPDATE warehouses
     SET name = ?, code = ?, location = ?, city = ?, state = ?, country = ?,
         manager_name = ?, contact_phone = ?, capacity_units = ?, status = ?
     WHERE id = ?`,
    [
      name.trim(),
      code.trim().toUpperCase(),
      location.trim(),
      city || null,
      state || null,
      country || 'India',
      manager_name || null,
      contact_phone || null,
      capacity_units,
      status || 'active',
      id,
    ]
  );
  const [updated] = await pool.query('SELECT * FROM warehouses WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Warehouse updated successfully.', data: updated[0] });
}

async function deleteWarehouse(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id, name FROM warehouses WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Warehouse not found.', 404);

  const [[{ invCount }]] = await pool.query(
    'SELECT COUNT(*) AS invCount FROM inventory WHERE warehouse_id = ? AND quantity > 0',
    [id]
  );
  if (invCount > 0) {
    throw new AppError(
      `Cannot delete "${existing[0].name}" because it still holds ${invCount} stocked SKU(s). Transfer stock out first.`,
      409
    );
  }

  await pool.query('DELETE FROM warehouses WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Warehouse deleted successfully.' });
}

module.exports = {
  listWarehouses,
  getWarehouse,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
};
