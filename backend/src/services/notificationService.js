async function createNotification(connection, {
  userId = null,
  type = 'system',
  title,
  message,
  severity = 'info',
  relatedEntity = null,
  relatedId = null,
}) {
  await connection.query(
    `INSERT INTO notifications (user_id, type, title, message, severity, related_entity, related_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, type, title, message, severity, relatedEntity, relatedId]
  );
}

async function checkAndNotifyStockLevel(connection, productId, warehouseId) {
  const [rows] = await connection.query(
    `SELECT i.id, i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS threshold,
            p.name AS product_name, p.sku, w.name AS warehouse_name, w.code AS warehouse_code
     FROM inventory i
     INNER JOIN products p ON p.id = i.product_id
     INNER JOIN warehouses w ON w.id = i.warehouse_id
     WHERE i.product_id = ? AND i.warehouse_id = ?
     LIMIT 1`,
    [productId, warehouseId]
  );

  if (rows.length === 0) return;
  const row = rows[0];

  if (row.quantity === 0) {
    await createNotification(connection, {
      type: 'out_of_stock',
      title: `Out of Stock: ${row.product_name}`,
      message: `${row.warehouse_name} (${row.warehouse_code}) has 0 units of ${row.sku} remaining (min: ${row.threshold}).`,
      severity: 'danger',
      relatedEntity: 'inventory',
      relatedId: row.id,
    });
  } else if (row.quantity <= row.threshold) {
    await createNotification(connection, {
      type: 'low_stock',
      title: `Low Stock: ${row.product_name}`,
      message: `${row.warehouse_name} (${row.warehouse_code}) is at ${row.quantity} units of ${row.sku} (min: ${row.threshold}).`,
      severity: 'warning',
      relatedEntity: 'inventory',
      relatedId: row.id,
    });
  }
}

module.exports = { createNotification, checkAndNotifyStockLevel };
