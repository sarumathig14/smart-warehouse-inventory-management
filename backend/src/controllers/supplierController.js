const { pool } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');

async function listSuppliers(req, res) {
  const { search = '', status = '' } = req.query;
  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(s.company_name LIKE ? OR s.contact_person LIKE ? OR s.email LIKE ? OR s.city LIKE ?)');
    params.push(like, like, like, like);
  }
  if (status) {
    clauses.push('s.status = ?');
    params.push(status);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT s.*,
            COUNT(po.id) AS total_orders,
            COALESCE(SUM(CASE WHEN po.status != 'cancelled' THEN po.total_amount ELSE 0 END), 0) AS total_spend
     FROM suppliers s
     LEFT JOIN purchase_orders po ON po.supplier_id = s.id
     ${where}
     GROUP BY s.id
     ORDER BY s.company_name ASC`,
    params
  );
  return sendSuccess(res, { data: rows });
}

async function getSupplier(req, res) {
  const { id } = req.params;
  const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) throw new AppError('Supplier not found.', 404);

  const [orders] = await pool.query(
    `SELECT po.id, po.po_number, po.status, po.order_date, po.expected_date, po.total_amount,
            w.name AS warehouse_name
     FROM purchase_orders po
     INNER JOIN warehouses w ON w.id = po.warehouse_id
     WHERE po.supplier_id = ?
     ORDER BY po.created_at DESC
     LIMIT 10`,
    [id]
  );

  return sendSuccess(res, { data: { ...rows[0], recentOrders: orders } });
}

async function createSupplier(req, res) {
  const { company_name, contact_person, email, phone, address, city, tax_id, lead_time_days, status, notes } = req.body;
  const [result] = await pool.query(
    `INSERT INTO suppliers
     (company_name, contact_person, email, phone, address, city, tax_id, lead_time_days, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      company_name.trim(),
      contact_person || null,
      email ? email.toLowerCase().trim() : null,
      phone || null,
      address || null,
      city || null,
      tax_id || null,
      lead_time_days ?? 7,
      status || 'active',
      notes || null,
    ]
  );
  const [created] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [result.insertId]);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supplier added successfully.',
    data: { ...created[0], total_orders: 0, total_spend: 0 },
  });
}

async function updateSupplier(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Supplier not found.', 404);

  const { company_name, contact_person, email, phone, address, city, tax_id, lead_time_days, status, notes } = req.body;
  await pool.query(
    `UPDATE suppliers
     SET company_name = ?, contact_person = ?, email = ?, phone = ?, address = ?, city = ?,
         tax_id = ?, lead_time_days = ?, status = ?, notes = ?
     WHERE id = ?`,
    [
      company_name.trim(),
      contact_person || null,
      email ? email.toLowerCase().trim() : null,
      phone || null,
      address || null,
      city || null,
      tax_id || null,
      lead_time_days ?? 7,
      status || 'active',
      notes || null,
      id,
    ]
  );
  const [updated] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Supplier updated successfully.', data: updated[0] });
}

async function deleteSupplier(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id, company_name FROM suppliers WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Supplier not found.', 404);

  const [[{ count }]] = await pool.query(
    'SELECT COUNT(*) AS count FROM purchase_orders WHERE supplier_id = ?',
    [id]
  );
  if (count > 0) {
    throw new AppError(
      `Cannot delete "${existing[0].company_name}" because ${count} purchase order(s) reference this supplier. Set status to inactive instead.`,
      409
    );
  }

  await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Supplier deleted successfully.' });
}

module.exports = {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
