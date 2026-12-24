const { pool, withTransaction } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');
const { recordStockMovementTx } = require('../services/stockService');

async function listMovements(req, res) {
  const {
    search = '',
    movement_type = '',
    warehouse_id = '',
    product_id = '',
    date_from = '',
    date_to = '',
    page = 1,
    limit = 20,
  } = req.query;

  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(sm.reference_no LIKE ? OR p.name LIKE ? OR p.sku LIKE ? OR sm.reason LIKE ?)');
    params.push(like, like, like, like);
  }
  if (movement_type) {
    clauses.push('sm.movement_type = ?');
    params.push(movement_type);
  }
  if (warehouse_id) {
    clauses.push('(sm.source_warehouse_id = ? OR sm.destination_warehouse_id = ?)');
    params.push(Number(warehouse_id), Number(warehouse_id));
  }
  if (product_id) {
    clauses.push('sm.product_id = ?');
    params.push(Number(product_id));
  }
  if (date_from) {
    clauses.push('DATE(sm.movement_date) >= ?');
    params.push(date_from);
  }
  if (date_to) {
    clauses.push('DATE(sm.movement_date) <= ?');
    params.push(date_to);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(limit) || 20));
  const offset = (pageNum - 1) * pageSize;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM stock_movements sm
     INNER JOIN products p ON p.id = sm.product_id
     ${where}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT sm.*, p.name AS product_name, p.sku, p.unit_of_measure,
            sw.name AS source_warehouse, sw.code AS source_warehouse_code,
            dw.name AS destination_warehouse, dw.code AS destination_warehouse_code,
            u.full_name AS performed_by_name,
            po.po_number
     FROM stock_movements sm
     INNER JOIN products p ON p.id = sm.product_id
     LEFT JOIN warehouses sw ON sw.id = sm.source_warehouse_id
     LEFT JOIN warehouses dw ON dw.id = sm.destination_warehouse_id
     INNER JOIN users u ON u.id = sm.performed_by
     LEFT JOIN purchase_orders po ON po.id = sm.purchase_order_id
     ${where}
     ORDER BY sm.movement_date DESC, sm.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return sendSuccess(res, {
    data: rows,
    meta: {
      total,
      page: pageNum,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  });
}

async function createMovement(req, res) {
  const {
    movement_type,
    product_id,
    source_warehouse_id,
    destination_warehouse_id,
    quantity,
    new_quantity,
    unit_cost,
    reason,
    notes,
    movement_date,
  } = req.body;

  const result = await withTransaction(async (connection) => {
    return recordStockMovementTx(connection, {
      movementType: movement_type,
      productId: product_id,
      sourceWarehouseId: source_warehouse_id || null,
      destinationWarehouseId: destination_warehouse_id || null,
      quantity: quantity !== undefined ? Number(quantity) : 0,
      newQuantityTarget: new_quantity !== undefined && new_quantity !== null ? Number(new_quantity) : null,
      unitCost: unit_cost !== undefined ? Number(unit_cost) : null,
      reason: reason || null,
      notes: notes || null,
      performedBy: req.user.id,
      movementDate: movement_date || null,
    });
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Stock ${movement_type} recorded successfully (${result.reference_no}).`,
    data: result,
  });
}

module.exports = { listMovements, createMovement };
