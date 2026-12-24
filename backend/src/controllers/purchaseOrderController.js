const { pool, withTransaction } = require('../config/db');
const { sendSuccess, AppError } = require('../utils/response');
const { generateReference } = require('../utils/reference');
const { recordStockMovementTx } = require('../services/stockService');
const { createNotification } = require('../services/notificationService');

async function listPurchaseOrders(req, res) {
  const { search = '', status = '', supplier_id = '', warehouse_id = '', page = 1, limit = 15 } = req.query;
  const clauses = [];
  const params = [];

  if (search.trim()) {
    const like = `%${search.trim()}%`;
    clauses.push('(po.po_number LIKE ? OR s.company_name LIKE ? OR w.name LIKE ?)');
    params.push(like, like, like);
  }
  if (status) {
    clauses.push('po.status = ?');
    params.push(status);
  }
  if (supplier_id) {
    clauses.push('po.supplier_id = ?');
    params.push(Number(supplier_id));
  }
  if (warehouse_id) {
    clauses.push('po.warehouse_id = ?');
    params.push(Number(warehouse_id));
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(limit) || 15));
  const offset = (pageNum - 1) * pageSize;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     INNER JOIN warehouses w ON w.id = po.warehouse_id
     ${where}`,
    params
  );

  const [rows] = await pool.query(
    `SELECT po.*, s.company_name AS supplier_name, w.name AS warehouse_name, w.code AS warehouse_code,
            cu.full_name AS created_by_name, au.full_name AS approved_by_name, ru.full_name AS received_by_name,
            (SELECT COUNT(*) FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS item_count,
            (SELECT COALESCE(SUM(poi.quantity), 0) FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS total_units
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     INNER JOIN warehouses w ON w.id = po.warehouse_id
     INNER JOIN users cu ON cu.id = po.created_by
     LEFT JOIN users au ON au.id = po.approved_by
     LEFT JOIN users ru ON ru.id = po.received_by
     ${where}
     ORDER BY po.created_at DESC, po.id DESC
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

async function getPurchaseOrder(req, res) {
  const { id } = req.params;
  const [rows] = await pool.query(
    `SELECT po.*, s.company_name AS supplier_name, s.contact_person AS supplier_contact,
            s.email AS supplier_email, s.phone AS supplier_phone,
            w.name AS warehouse_name, w.code AS warehouse_code, w.location AS warehouse_location,
            cu.full_name AS created_by_name, au.full_name AS approved_by_name, ru.full_name AS received_by_name
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     INNER JOIN warehouses w ON w.id = po.warehouse_id
     INNER JOIN users cu ON cu.id = po.created_by
     LEFT JOIN users au ON au.id = po.approved_by
     LEFT JOIN users ru ON ru.id = po.received_by
     WHERE po.id = ?
     LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new AppError('Purchase order not found.', 404);

  const [items] = await pool.query(
    `SELECT poi.*, p.name AS product_name, p.sku, p.unit_of_measure
     FROM purchase_order_items poi
     INNER JOIN products p ON p.id = poi.product_id
     WHERE poi.purchase_order_id = ?
     ORDER BY p.name ASC`,
    [id]
  );

  return sendSuccess(res, { data: { ...rows[0], items } });
}

async function createPurchaseOrder(req, res) {
  const { supplier_id, warehouse_id, order_date, expected_date, tax_rate, notes, items, status } = req.body;

  const createdPo = await withTransaction(async (connection) => {
    const [sup] = await connection.query('SELECT id, company_name FROM suppliers WHERE id = ? LIMIT 1', [supplier_id]);
    if (sup.length === 0) throw new AppError('Selected supplier does not exist.', 404);

    const [wh] = await connection.query('SELECT id, name FROM warehouses WHERE id = ? LIMIT 1', [warehouse_id]);
    if (wh.length === 0) throw new AppError('Selected warehouse does not exist.', 404);

    // Deduplicate products check
    const seen = new Set();
    let subtotal = 0;
    const preparedItems = [];

    for (const item of items) {
      if (seen.has(item.product_id)) {
        throw new AppError('Duplicate products in the same purchase order are not allowed. Combine quantities instead.', 400);
      }
      seen.add(item.product_id);

      const [prodRows] = await connection.query('SELECT id, unit_price, name FROM products WHERE id = ? LIMIT 1', [item.product_id]);
      if (prodRows.length === 0) {
        throw new AppError(`Product ID ${item.product_id} does not exist.`, 404);
      }
      const unitPrice = item.unit_price !== undefined ? Number(item.unit_price) : Number(prodRows[0].unit_price);
      const qty = Number(item.quantity);
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotal += lineTotal;

      preparedItems.push({
        product_id: item.product_id,
        quantity: qty,
        unit_price: unitPrice,
        line_total: lineTotal,
      });
    }

    const effectiveTaxRate = tax_rate !== undefined ? Number(tax_rate) : 18.0;
    const taxAmount = Number(((subtotal * effectiveTaxRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));
    const poNumber = generateReference('PO');
    const initialStatus = status === 'draft' ? 'draft' : 'pending';

    const [poResult] = await connection.query(
      `INSERT INTO purchase_orders
       (po_number, supplier_id, warehouse_id, status, order_date, expected_date,
        subtotal, tax_rate, tax_amount, total_amount, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        poNumber,
        supplier_id,
        warehouse_id,
        initialStatus,
        order_date || new Date().toISOString().slice(0, 10),
        expected_date || null,
        subtotal,
        effectiveTaxRate,
        taxAmount,
        totalAmount,
        notes || null,
        req.user.id,
      ]
    );

    const poId = poResult.insertId;
    for (const item of preparedItems) {
      await connection.query(
        `INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity, received_quantity, unit_price, line_total)
         VALUES (?, ?, ?, 0, ?, ?)`,
        [poId, item.product_id, item.quantity, item.unit_price, item.line_total]
      );
    }

    if (initialStatus === 'pending') {
      await createNotification(connection, {
        type: 'purchase_order',
        title: `New Purchase Order: ${poNumber}`,
        message: `Purchase order for ${sup[0].company_name} (${preparedItems.length} item(s)) is pending approval.`,
        severity: 'info',
        relatedEntity: 'purchase_order',
        relatedId: poId,
      });
    }

    return { id: poId, po_number: poNumber, status: initialStatus, total_amount: totalAmount };
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Purchase order ${createdPo.po_number} created successfully.`,
    data: createdPo,
  });
}

async function updatePurchaseOrderStatus(req, res) {
  const { id } = req.params;
  const { action } = req.body; // 'submit' | 'approve' | 'cancel' | 'receive'

  const result = await withTransaction(async (connection) => {
    const [poRows] = await connection.query(
      `SELECT po.*, s.company_name AS supplier_name
       FROM purchase_orders po
       INNER JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.id = ? FOR UPDATE`,
      [id]
    );
    if (poRows.length === 0) throw new AppError('Purchase order not found.', 404);
    const po = poRows[0];

    if (action === 'submit') {
      if (po.status !== 'draft') {
        throw new AppError('Only draft purchase orders can be submitted for approval.', 400);
      }
      await connection.query('UPDATE purchase_orders SET status = ? WHERE id = ?', ['pending', id]);
      return { status: 'pending', message: `${po.po_number} submitted for approval.` };
    }

    if (action === 'approve') {
      if (!['admin', 'warehouse_manager'].includes(req.user.role)) {
        throw new AppError('Only administrators and warehouse managers can approve purchase orders.', 403);
      }
      if (!['draft', 'pending'].includes(po.status)) {
        throw new AppError(`Cannot approve a purchase order with status "${po.status}".`, 400);
      }
      await connection.query(
        'UPDATE purchase_orders SET status = ?, approved_by = ? WHERE id = ?',
        ['approved', req.user.id, id]
      );
      await createNotification(connection, {
        type: 'purchase_order',
        title: `Approved: ${po.po_number}`,
        message: `Purchase order from ${po.supplier_name} has been approved and is ready to receive.`,
        severity: 'success',
        relatedEntity: 'purchase_order',
        relatedId: po.id,
      });
      return { status: 'approved', message: `${po.po_number} approved.` };
    }

    if (action === 'cancel') {
      if (!['admin', 'warehouse_manager'].includes(req.user.role)) {
        throw new AppError('Only administrators and warehouse managers can cancel purchase orders.', 403);
      }
      if (po.status === 'received') {
        throw new AppError('Received purchase orders cannot be cancelled because inventory has already been updated.', 400);
      }
      if (po.status === 'cancelled') {
        throw new AppError('This purchase order is already cancelled.', 400);
      }
      await connection.query('UPDATE purchase_orders SET status = ? WHERE id = ?', ['cancelled', id]);
      return { status: 'cancelled', message: `${po.po_number} cancelled.` };
    }

    if (action === 'receive') {
      if (po.status === 'received') {
        throw new AppError('This purchase order has already been received. Duplicate stock additions are blocked.', 409);
      }
      if (po.status !== 'approved') {
        throw new AppError('Only approved purchase orders can be received into inventory.', 400);
      }

      const [items] = await connection.query(
        'SELECT * FROM purchase_order_items WHERE purchase_order_id = ? FOR UPDATE',
        [id]
      );
      if (items.length === 0) {
        throw new AppError('Cannot receive a purchase order with no line items.', 400);
      }

      for (const item of items) {
        const remainingQty = item.quantity - item.received_quantity;
        if (remainingQty <= 0) continue;

        await recordStockMovementTx(connection, {
          movementType: 'IN',
          productId: item.product_id,
          destinationWarehouseId: po.warehouse_id,
          quantity: remainingQty,
          unitCost: item.unit_price,
          reason: `Purchase order ${po.po_number} received`,
          notes: `Supplier: ${po.supplier_name}`,
          performedBy: req.user.id,
          purchaseOrderId: po.id,
        });

        await connection.query(
          'UPDATE purchase_order_items SET received_quantity = quantity WHERE id = ?',
          [item.id]
        );
      }

      await connection.query(
        'UPDATE purchase_orders SET status = ?, received_date = NOW(), received_by = ? WHERE id = ?',
        ['received', req.user.id, id]
      );

      await createNotification(connection, {
        type: 'purchase_order',
        title: `Stock Received: ${po.po_number}`,
        message: `All ${items.length} line item(s) from ${po.supplier_name} have been added to warehouse inventory.`,
        severity: 'success',
        relatedEntity: 'purchase_order',
        relatedId: po.id,
      });

      return { status: 'received', message: `${po.po_number} received and inventory updated successfully.` };
    }

    throw new AppError(`Invalid purchase order action: ${action}`, 400);
  });

  return sendSuccess(res, { message: result.message, data: { status: result.status } });
}

module.exports = {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrderStatus,
};
