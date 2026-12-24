const { pool, withTransaction } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');
const { recordStockMovementTx } = require('../services/stockService');

async function listProducts(req, res) {
  const {
    search = '',
    category_id = '',
    status = '',
    sort_by = 'name',
    sort_dir = 'asc',
    page = 1,
    limit = 20,
  } = req.query;

  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)');
    params.push(like, like, like);
  }
  if (category_id) {
    clauses.push('p.category_id = ?');
    params.push(Number(category_id));
  }
  if (status) {
    clauses.push('p.status = ?');
    params.push(status);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sortMap = {
    name: 'p.name',
    sku: 'p.sku',
    unit_price: 'p.unit_price',
    total_quantity: 'total_quantity',
    created_at: 'p.created_at',
  };
  const orderCol = sortMap[sort_by] || 'p.name';
  const orderDir = sort_dir.toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(limit) || 20));
  const offset = (pageNum - 1) * pageSize;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM products p ${where}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT p.*, c.name AS category_name, c.code AS category_code,
            COALESCE(SUM(i.quantity), 0) AS total_quantity,
            COUNT(DISTINCT i.warehouse_id) AS warehouse_count,
            COALESCE(SUM(i.quantity) * p.unit_price, 0) AS stock_value
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN inventory i ON i.product_id = p.id
     ${where}
     GROUP BY p.id, c.name, c.code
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

async function getProduct(req, res) {
  const { id } = req.params;
  const [rows] = await pool.query(
    `SELECT p.*, c.name AS category_name, c.code AS category_code,
            COALESCE(SUM(i.quantity), 0) AS total_quantity
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN inventory i ON i.product_id = p.id
     WHERE p.id = ?
     GROUP BY p.id, c.name, c.code`,
    [id]
  );
  if (rows.length === 0) throw new AppError('Product not found.', 404);

  const [stockByWarehouse] = await pool.query(
    `SELECT i.id, i.warehouse_id, i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
            i.bin_location, i.last_restocked_at, w.name AS warehouse_name, w.code AS warehouse_code, w.city
     FROM inventory i
     INNER JOIN warehouses w ON w.id = i.warehouse_id
     INNER JOIN products p ON p.id = i.product_id
     WHERE i.product_id = ?
     ORDER BY w.name ASC`,
    [id]
  );

  const [recentMovements] = await pool.query(
    `SELECT sm.*, sw.name AS source_warehouse, dw.name AS destination_warehouse, u.full_name AS performed_by_name
     FROM stock_movements sm
     LEFT JOIN warehouses sw ON sw.id = sm.source_warehouse_id
     LEFT JOIN warehouses dw ON dw.id = sm.destination_warehouse_id
     INNER JOIN users u ON u.id = sm.performed_by
     WHERE sm.product_id = ?
     ORDER BY sm.movement_date DESC
     LIMIT 10`,
    [id]
  );

  return sendSuccess(res, {
    data: {
      ...rows[0],
      stockByWarehouse,
      recentMovements,
    },
  });
}

async function createProduct(req, res) {
  const {
    name,
    sku,
    description,
    category_id,
    unit_of_measure,
    unit_price,
    min_stock_level,
    status,
    warehouse_id,
    initial_quantity,
    bin_location,
  } = req.body;

  const normalizedSku = sku.trim().toUpperCase();

  const product = await withTransaction(async (connection) => {
    const [cat] = await connection.query('SELECT id FROM categories WHERE id = ? LIMIT 1', [category_id]);
    if (cat.length === 0) throw new AppError('Selected category does not exist.', 404);

    const [dup] = await connection.query('SELECT id FROM products WHERE sku = ? LIMIT 1', [normalizedSku]);
    if (dup.length > 0) throw new AppError(`A product with SKU "${normalizedSku}" already exists.`, 409);

    const [result] = await connection.query(
      `INSERT INTO products
       (name, sku, description, category_id, unit_of_measure, unit_price, min_stock_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        normalizedSku,
        description || null,
        category_id,
        unit_of_measure || 'pcs',
        unit_price,
        min_stock_level ?? 10,
        status || 'active',
      ]
    );

    const productId = result.insertId;

    if (warehouse_id) {
      const [wh] = await connection.query('SELECT id FROM warehouses WHERE id = ? LIMIT 1', [warehouse_id]);
      if (wh.length === 0) throw new AppError('Selected warehouse does not exist.', 404);

      const qty = Number(initial_quantity) || 0;
      await connection.query(
        `INSERT INTO inventory (product_id, warehouse_id, quantity, min_stock_level, bin_location, last_restocked_at)
         VALUES (?, ?, 0, ?, ?, ?)`,
        [productId, warehouse_id, min_stock_level ?? 10, bin_location || null, qty > 0 ? new Date() : null]
      );

      if (qty > 0) {
        await recordStockMovementTx(connection, {
          movementType: 'IN',
          productId,
          destinationWarehouseId: warehouse_id,
          quantity: qty,
          unitCost: unit_price,
          reason: 'Initial opening stock',
          performedBy: req.user.id,
        });
      }
    }

    const [rows] = await connection.query(
      `SELECT p.*, c.name AS category_name, COALESCE(SUM(i.quantity), 0) AS total_quantity
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       LEFT JOIN inventory i ON i.product_id = p.id
       WHERE p.id = ?
       GROUP BY p.id, c.name`,
      [productId]
    );
    return rows[0];
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully.',
    data: product,
  });
}

async function updateProduct(req, res) {
  const { id } = req.params;
  const { name, sku, description, category_id, unit_of_measure, unit_price, min_stock_level, status } = req.body;
  const normalizedSku = sku.trim().toUpperCase();

  const [existing] = await pool.query('SELECT id FROM products WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Product not found.', 404);

  const [dup] = await pool.query('SELECT id FROM products WHERE sku = ? AND id != ? LIMIT 1', [normalizedSku, id]);
  if (dup.length > 0) throw new AppError(`Another product already uses SKU "${normalizedSku}".`, 409);

  await pool.query(
    `UPDATE products
     SET name = ?, sku = ?, description = ?, category_id = ?, unit_of_measure = ?,
         unit_price = ?, min_stock_level = ?, status = ?
     WHERE id = ?`,
    [
      name.trim(),
      normalizedSku,
      description || null,
      category_id,
      unit_of_measure || 'pcs',
      unit_price,
      min_stock_level ?? 10,
      status || 'active',
      id,
    ]
  );

  const [updated] = await pool.query(
    `SELECT p.*, c.name AS category_name, COALESCE(SUM(i.quantity), 0) AS total_quantity
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     LEFT JOIN inventory i ON i.product_id = p.id
     WHERE p.id = ?
     GROUP BY p.id, c.name`,
    [id]
  );

  return sendSuccess(res, { message: 'Product updated successfully.', data: updated[0] });
}

async function deleteProduct(req, res) {
  const { id } = req.params;
  const [existing] = await pool.query('SELECT id, name FROM products WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError('Product not found.', 404);

  const [[{ movCount }]] = await pool.query(
    'SELECT COUNT(*) AS movCount FROM stock_movements WHERE product_id = ?',
    [id]
  );
  const [[{ poCount }]] = await pool.query(
    'SELECT COUNT(*) AS poCount FROM purchase_order_items WHERE product_id = ?',
    [id]
  );

  if (movCount > 0 || poCount > 0) {
    throw new AppError(
      `Cannot delete "${existing[0].name}" because it has historical stock movements or purchase orders. Mark it as inactive or discontinued instead.`,
      409
    );
  }

  await pool.query('DELETE FROM products WHERE id = ?', [id]);
  return sendSuccess(res, { message: 'Product deleted successfully.' });
}

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
};
