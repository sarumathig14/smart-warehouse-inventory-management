const { AppError } = require('../utils/response');
const { generateReference } = require('../utils/reference');
const { checkAndNotifyStockLevel } = require('./notificationService');

async function getOrCreateInventoryRow(connection, productId, warehouseId) {
  const [rows] = await connection.query(
    `SELECT * FROM inventory WHERE product_id = ? AND warehouse_id = ? FOR UPDATE`,
    [productId, warehouseId]
  );
  if (rows.length > 0) {
    return rows[0];
  }
  await connection.query(
    `INSERT INTO inventory (product_id, warehouse_id, quantity) VALUES (?, ?, 0)`,
    [productId, warehouseId]
  );
  const [created] = await connection.query(
    `SELECT * FROM inventory WHERE product_id = ? AND warehouse_id = ? FOR UPDATE`,
    [productId, warehouseId]
  );
  return created[0];
}

async function recordStockMovementTx(connection, {
  movementType,
  productId,
  sourceWarehouseId = null,
  destinationWarehouseId = null,
  quantity,
  newQuantityTarget = null,
  unitCost = null,
  reason = null,
  notes = null,
  performedBy,
  purchaseOrderId = null,
  referenceNo = null,
  movementDate = null,
}) {
  // Validate product exists
  const [productRows] = await connection.query(
    'SELECT id, name, sku, unit_price FROM products WHERE id = ? LIMIT 1',
    [productId]
  );
  if (productRows.length === 0) {
    throw new AppError('Selected product does not exist.', 404);
  }
  const product = productRows[0];
  const resolvedUnitCost = unitCost !== null && unitCost !== undefined ? unitCost : product.unit_price;
  const ref = referenceNo || generateReference('MOV');
  const effectiveDate = movementDate ? new Date(movementDate) : new Date();

  let previousQty = 0;
  let newQty = 0;
  let recordedDelta = Number(quantity);

  if (movementType === 'IN') {
    if (!destinationWarehouseId) {
      throw new AppError('Destination warehouse is required for Stock In.', 400);
    }
    if (!Number.isInteger(recordedDelta) || recordedDelta <= 0) {
      throw new AppError('Stock In quantity must be a positive whole number.', 400);
    }
    const [wh] = await connection.query('SELECT id FROM warehouses WHERE id = ? LIMIT 1', [destinationWarehouseId]);
    if (wh.length === 0) throw new AppError('Destination warehouse not found.', 404);

    const inv = await getOrCreateInventoryRow(connection, productId, destinationWarehouseId);
    previousQty = inv.quantity;
    newQty = previousQty + recordedDelta;

    await connection.query(
      'UPDATE inventory SET quantity = ?, last_restocked_at = NOW() WHERE id = ?',
      [newQty, inv.id]
    );
  } else if (movementType === 'OUT') {
    if (!sourceWarehouseId) {
      throw new AppError('Source warehouse is required for Stock Out.', 400);
    }
    if (!Number.isInteger(recordedDelta) || recordedDelta <= 0) {
      throw new AppError('Stock Out quantity must be a positive whole number.', 400);
    }
    const inv = await getOrCreateInventoryRow(connection, productId, sourceWarehouseId);
    previousQty = inv.quantity;
    if (previousQty < recordedDelta) {
      throw new AppError(
        `Insufficient stock for ${product.sku}. Available: ${previousQty}, requested: ${recordedDelta}.`,
        400
      );
    }
    newQty = previousQty - recordedDelta;
    await connection.query('UPDATE inventory SET quantity = ? WHERE id = ?', [newQty, inv.id]);
  } else if (movementType === 'TRANSFER') {
    if (!sourceWarehouseId || !destinationWarehouseId) {
      throw new AppError('Both source and destination warehouses are required for a transfer.', 400);
    }
    if (Number(sourceWarehouseId) === Number(destinationWarehouseId)) {
      throw new AppError('Source and destination warehouses must be different.', 400);
    }
    if (!Number.isInteger(recordedDelta) || recordedDelta <= 0) {
      throw new AppError('Transfer quantity must be a positive whole number.', 400);
    }

    const [dstWh] = await connection.query('SELECT id FROM warehouses WHERE id = ? LIMIT 1', [destinationWarehouseId]);
    if (dstWh.length === 0) throw new AppError('Destination warehouse not found.', 404);

    // Lock in consistent ID order to prevent deadlocks
    const firstId = Math.min(Number(sourceWarehouseId), Number(destinationWarehouseId));
    const secondId = Math.max(Number(sourceWarehouseId), Number(destinationWarehouseId));
    const firstRow = await getOrCreateInventoryRow(connection, productId, firstId);
    const secondRow = await getOrCreateInventoryRow(connection, productId, secondId);

    const srcInv = Number(sourceWarehouseId) === firstId ? firstRow : secondRow;
    const dstInv = Number(destinationWarehouseId) === firstId ? firstRow : secondRow;

    previousQty = srcInv.quantity;
    if (previousQty < recordedDelta) {
      throw new AppError(
        `Insufficient stock in source warehouse for ${product.sku}. Available: ${previousQty}, requested: ${recordedDelta}.`,
        400
      );
    }

    newQty = srcInv.quantity - recordedDelta;
    const dstNewQty = dstInv.quantity + recordedDelta;

    await connection.query('UPDATE inventory SET quantity = ? WHERE id = ?', [newQty, srcInv.id]);
    await connection.query(
      'UPDATE inventory SET quantity = ?, last_restocked_at = NOW() WHERE id = ?',
      [dstNewQty, dstInv.id]
    );
  } else if (movementType === 'ADJUSTMENT') {
    const targetWarehouseId = destinationWarehouseId || sourceWarehouseId;
    if (!targetWarehouseId) {
      throw new AppError('Warehouse is required for stock adjustment.', 400);
    }
    const [wh] = await connection.query('SELECT id FROM warehouses WHERE id = ? LIMIT 1', [targetWarehouseId]);
    if (wh.length === 0) throw new AppError('Warehouse not found.', 404);

    const inv = await getOrCreateInventoryRow(connection, productId, targetWarehouseId);
    previousQty = inv.quantity;

    if (newQuantityTarget !== null && newQuantityTarget !== undefined) {
      const target = Number(newQuantityTarget);
      if (!Number.isInteger(target) || target < 0) {
        throw new AppError('Adjusted stock quantity must be a non-negative whole number.', 400);
      }
      newQty = target;
      recordedDelta = target - previousQty;
    } else {
      if (!Number.isInteger(recordedDelta) || recordedDelta === 0) {
        throw new AppError('Adjustment quantity must be a non-zero whole number.', 400);
      }
      newQty = previousQty + recordedDelta;
      if (newQty < 0) {
        throw new AppError(
          `Adjustment would result in negative stock (${newQty}) for ${product.sku}. Current quantity: ${previousQty}.`,
          400
        );
      }
    }

    await connection.query('UPDATE inventory SET quantity = ? WHERE id = ?', [newQty, inv.id]);
    destinationWarehouseId = targetWarehouseId;
    sourceWarehouseId = null;
  } else {
    throw new AppError(`Invalid movement type: ${movementType}`, 400);
  }

  const [insertResult] = await connection.query(
    `INSERT INTO stock_movements
     (reference_no, movement_type, product_id, source_warehouse_id, destination_warehouse_id,
      quantity, previous_quantity, new_quantity, unit_cost, reason, notes, performed_by,
      purchase_order_id, movement_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ref,
      movementType,
      productId,
      sourceWarehouseId,
      destinationWarehouseId,
      recordedDelta,
      previousQty,
      newQty,
      resolvedUnitCost,
      reason,
      notes,
      performedBy,
      purchaseOrderId,
      effectiveDate,
    ]
  );

  // Trigger alerts where stock decreased or changed
  if (movementType === 'OUT' || movementType === 'TRANSFER') {
    await checkAndNotifyStockLevel(connection, productId, sourceWarehouseId);
  }
  if (movementType === 'ADJUSTMENT' && newQty <= previousQty) {
    await checkAndNotifyStockLevel(connection, productId, destinationWarehouseId);
  }

  return {
    id: insertResult.insertId,
    reference_no: ref,
    movement_type: movementType,
    product_id: productId,
    previous_quantity: previousQty,
    new_quantity: newQty,
    quantity: recordedDelta,
  };
}

module.exports = { getOrCreateInventoryRow, recordStockMovementTx };
