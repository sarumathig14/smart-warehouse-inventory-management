const { pool } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');

async function getReport(req, res) {
  const { type = 'inventory', date_from = '', date_to = '', warehouse_id = '', category_id = '' } = req.query;

  if (type === 'inventory') {
    const clauses = [];
    const params = [];
    if (warehouse_id) {
      clauses.push('i.warehouse_id = ?');
      params.push(Number(warehouse_id));
    }
    if (category_id) {
      clauses.push('p.category_id = ?');
      params.push(Number(category_id));
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT p.sku, p.name AS product_name, c.name AS category_name,
              w.code AS warehouse_code, w.name AS warehouse_name,
              i.bin_location, i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
              p.unit_price, (i.quantity * p.unit_price) AS stock_value,
              CASE
                WHEN i.quantity = 0 THEN 'Out of Stock'
                WHEN i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level) THEN 'Low Stock'
                ELSE 'In Stock'
              END AS status
       FROM inventory i
       INNER JOIN products p ON p.id = i.product_id
       INNER JOIN categories c ON c.id = p.category_id
       INNER JOIN warehouses w ON w.id = i.warehouse_id
       ${where}
       ORDER BY w.name ASC, p.name ASC`,
      params
    );
    return sendSuccess(res, { data: { type, rows } });
  }

  if (type === 'low_stock' || type === 'out_of_stock') {
    const clauses = [
      type === 'out_of_stock'
        ? 'i.quantity = 0'
        : 'i.quantity > 0 AND i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level)',
    ];
    const params = [];
    if (warehouse_id) {
      clauses.push('i.warehouse_id = ?');
      params.push(Number(warehouse_id));
    }
    const [rows] = await pool.query(
      `SELECT p.sku, p.name AS product_name, c.name AS category_name,
              w.code AS warehouse_code, w.name AS warehouse_name,
              i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
              (COALESCE(i.min_stock_level, p.min_stock_level) - i.quantity) AS shortage_units,
              p.unit_price,
              GREATEST(0, COALESCE(i.min_stock_level, p.min_stock_level) * 2 - i.quantity) AS suggested_reorder_qty
       FROM inventory i
       INNER JOIN products p ON p.id = i.product_id
       INNER JOIN categories c ON c.id = p.category_id
       INNER JOIN warehouses w ON w.id = i.warehouse_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY shortage_units DESC`,
      params
    );
    return sendSuccess(res, { data: { type, rows } });
  }

  if (type === 'movements') {
    const clauses = [];
    const params = [];
    if (date_from) {
      clauses.push('DATE(sm.movement_date) >= ?');
      params.push(date_from);
    }
    if (date_to) {
      clauses.push('DATE(sm.movement_date) <= ?');
      params.push(date_to);
    }
    if (warehouse_id) {
      clauses.push('(sm.source_warehouse_id = ? OR sm.destination_warehouse_id = ?)');
      params.push(Number(warehouse_id), Number(warehouse_id));
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT sm.reference_no, DATE_FORMAT(sm.movement_date, '%Y-%m-%d %H:%i') AS movement_date,
              sm.movement_type, p.sku, p.name AS product_name,
              COALESCE(sw.name, '-') AS source_warehouse,
              COALESCE(dw.name, '-') AS destination_warehouse,
              sm.previous_quantity, sm.quantity, sm.new_quantity,
              u.full_name AS performed_by, COALESCE(sm.reason, '-') AS reason
       FROM stock_movements sm
       INNER JOIN products p ON p.id = sm.product_id
       LEFT JOIN warehouses sw ON sw.id = sm.source_warehouse_id
       LEFT JOIN warehouses dw ON dw.id = sm.destination_warehouse_id
       INNER JOIN users u ON u.id = sm.performed_by
       ${where}
       ORDER BY sm.movement_date DESC`,
      params
    );
    return sendSuccess(res, { data: { type, rows } });
  }

  if (type === 'warehouses') {
    const [rows] = await pool.query(`
      SELECT w.code, w.name AS warehouse_name, w.city, w.status, w.capacity_units,
             COUNT(DISTINCT i.product_id) AS sku_count,
             COALESCE(SUM(i.quantity), 0) AS total_units,
             COALESCE(SUM(i.quantity * p.unit_price), 0) AS total_value,
             ROUND(LEAST(100, (COALESCE(SUM(i.quantity), 0) / NULLIF(w.capacity_units, 0)) * 100), 1) AS utilization_pct,
             SUM(CASE WHEN i.quantity = 0 THEN 1 ELSE 0 END) AS out_of_stock_skus,
             SUM(CASE WHEN i.quantity > 0 AND i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level) THEN 1 ELSE 0 END) AS low_stock_skus
      FROM warehouses w
      LEFT JOIN inventory i ON i.warehouse_id = w.id
      LEFT JOIN products p ON p.id = i.product_id
      GROUP BY w.id, w.code, w.name, w.city, w.status, w.capacity_units
      ORDER BY total_value DESC
    `);
    return sendSuccess(res, { data: { type, rows } });
  }

  if (type === 'purchase_orders') {
    const clauses = [];
    const params = [];
    if (date_from) {
      clauses.push('po.order_date >= ?');
      params.push(date_from);
    }
    if (date_to) {
      clauses.push('po.order_date <= ?');
      params.push(date_to);
    }
    if (warehouse_id) {
      clauses.push('po.warehouse_id = ?');
      params.push(Number(warehouse_id));
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT po.po_number, DATE_FORMAT(po.order_date, '%Y-%m-%d') AS order_date,
              DATE_FORMAT(po.expected_date, '%Y-%m-%d') AS expected_date,
              s.company_name AS supplier_name, w.name AS warehouse_name,
              po.status, po.subtotal, po.tax_amount, po.total_amount,
              u.full_name AS created_by
       FROM purchase_orders po
       INNER JOIN suppliers s ON s.id = po.supplier_id
       INNER JOIN warehouses w ON w.id = po.warehouse_id
       INNER JOIN users u ON u.id = po.created_by
       ${where}
       ORDER BY po.order_date DESC`,
      params
    );
    return sendSuccess(res, { data: { type, rows } });
  }

  throw new AppError(`Unknown report type: ${type}`, 400);
}

module.exports = { getReport };
