const { pool, withTransaction } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');
const { recordStockMovementTx } = require('../services/stockService');

async function listInventory(req, res) {
  const {
    search = '',
    category_id = '',
    warehouse_id = '',
    stock_status = '',
    sort_by = 'product_name',
    sort_dir = 'asc',
    page = 1,
    limit = 15,
  } = req.query;

  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(p.name LIKE ? OR p.sku LIKE ? OR i.bin_location LIKE ? OR w.name LIKE ?)');
    params.push(like, like, like, like);
  }
  if (category_id) {
    clauses.push('p.category_id = ?');
    params.push(Number(category_id));
  }
  if (warehouse_id) {
    clauses.push('i.warehouse_id = ?');
    params.push(Number(warehouse_id));
  }
  if (stock_status === 'out_of_stock') {
    clauses.push('i.quantity = 0');
  } else if (stock_status === 'low_stock') {
    clauses.push('i.quantity > 0 AND i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level)');
  } else if (stock_status === 'in_stock') {
    clauses.push('i.quantity > COALESCE(i.min_stock_level, p.min_stock_level)');
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sortMap = {
    product_name: 'p.name',
    sku: 'p.sku',
    warehouse_name: 'w.name',
    quantity: 'i.quantity',
    unit_price: 'p.unit_price',
    stock_value: 'stock_value',
    updated_at: 'i.updated_at',
  };
  const orderCol = sortMap[sort_by] || 'p.name';
  const orderDir = sort_dir.toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(limit) || 15));
  const offset = (pageNum - 1) * pageSize;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM inventory i
     INNER JOIN products p ON p.id = i.product_id
     INNER JOIN warehouses w ON w.id = i.warehouse_id
     INNER JOIN categories c ON c.id = p.category_id
     ${where}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT i.id, i.product_id, i.warehouse_id, i.quantity,
            COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
            i.bin_location, i.last_restocked_at, i.updated_at,
            p.name AS product_name, p.sku, p.description AS product_description,
            p.unit_price, p.unit_of_measure, p.status AS product_status,
            c.id AS category_id, c.name AS category_name, c.code AS category_code,
            w.name AS warehouse_name, w.code AS warehouse_code, w.city AS warehouse_city,
            (i.quantity * p.unit_price) AS stock_value,
            CASE
              WHEN i.quantity = 0 THEN 'out_of_stock'
              WHEN i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level) THEN 'low_stock'
              ELSE 'in_stock'
            END AS stock_status
     FROM inventory i
     INNER JOIN products p ON p.id = i.product_id
     INNER JOIN warehouses w ON w.id = i.warehouse_id
     INNER JOIN categories c ON c.id = p.category_id
     ${where}
     ORDER BY ${orderCol} ${orderDir}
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

async function addInventory(req, res) {
  const { product_id, warehouse_id, quantity, min_stock_level, bin_location } = req.body;

  const result = await withTransaction(async (connection) => {
    const [existing] = await connection.query(
      'SELECT id FROM inventory WHERE product_id = ? AND warehouse_id = ? LIMIT 1',
      [product_id, warehouse_id]
    );
    if (existing.length > 0) {
      throw new AppError(
        'Inventory record for this product and warehouse already exists. Use Edit or Stock Movement to update quantity.',
        409
      );
    }

    const [insert] = await connection.query(
      `INSERT INTO inventory (product_id, warehouse_id, quantity, min_stock_level, bin_location, last_restocked_at)
       VALUES (?, ?, 0, ?, ?, ?)`,
      [product_id, warehouse_id, min_stock_level ?? null, bin_location || null, quantity > 0 ? new Date() : null]
    );

    if (quantity > 0) {
      await recordStockMovementTx(connection, {
        movementType: 'IN',
        productId: product_id,
        destinationWarehouseId: warehouse_id,
        quantity,
        reason: 'Inventory record created',
        performedBy: req.user.id,
      });
    }

    const [rows] = await connection.query(
      `SELECT i.*, p.name AS product_name, p.sku, w.name AS warehouse_name
       FROM inventory i
       INNER JOIN products p ON p.id = i.product_id
       INNER JOIN warehouses w ON w.id = i.warehouse_id
       WHERE i.id = ?`,
      [insert.insertId]
    );
    return rows[0];
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Inventory record added successfully.',
    data: result,
  });
}

async function updateInventory(req, res) {
  const { id } = req.params;
  const { quantity, min_stock_level, bin_location, reason } = req.body;

  const updated = await withTransaction(async (connection) => {
    const [existingRows] = await connection.query('SELECT * FROM inventory WHERE id = ? FOR UPDATE', [id]);
    if (existingRows.length === 0) throw new AppError('Inventory record not found.', 404);
    const existing = existingRows[0];

    await connection.query(
      'UPDATE inventory SET min_stock_level = ?, bin_location = ? WHERE id = ?',
      [min_stock_level ?? null, bin_location || null, id]
    );

    if (quantity !== undefined && Number(quantity) !== existing.quantity) {
      await recordStockMovementTx(connection, {
        movementType: 'ADJUSTMENT',
        productId: existing.product_id,
        destinationWarehouseId: existing.warehouse_id,
        newQuantityTarget: Number(quantity),
        reason: reason || 'Manual inventory update',
        performedBy: req.user.id,
      });
    }

    const [rows] = await connection.query(
      `SELECT i.*, p.name AS product_name, p.sku, w.name AS warehouse_name
       FROM inventory i
       INNER JOIN products p ON p.id = i.product_id
       INNER JOIN warehouses w ON w.id = i.warehouse_id
       WHERE i.id = ?`,
      [id]
    );
    return rows[0];
  });

  return sendSuccess(res, {
    message: 'Inventory updated successfully.',
    data: updated,
  });
}

async function deleteInventory(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT * FROM inventory WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Inventory record not found.', 404);

  if (existing[0].quantity > 0) {
    throw new AppError(
      'Cannot delete an inventory location that still has stock. Adjust or transfer the quantity to 0 first.',
      409
    );
  }

  await pool.query('DELETE FROM inventory WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Inventory record deleted successfully.' });
}

module.exports = {
  listInventory,
  addInventory,
  updateInventory,
  deleteInventory,
};
