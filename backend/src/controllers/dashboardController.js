const { pool } = require('../config/db');
const { sendSuccess } = require('../utils/response');

async function getDashboard(req, res) {
  // Core KPI cards
  const [[stats]] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM products WHERE status = 'active') AS total_products,
      (SELECT COALESCE(SUM(quantity), 0) FROM inventory) AS total_stock_quantity,
      (SELECT COALESCE(SUM(i.quantity * p.unit_price), 0)
         FROM inventory i INNER JOIN products p ON p.id = i.product_id) AS total_inventory_value,
      (SELECT COUNT(*)
         FROM inventory i INNER JOIN products p ON p.id = i.product_id
         WHERE i.quantity > 0 AND i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level)) AS low_stock_items,
      (SELECT COUNT(*) FROM inventory WHERE quantity = 0) AS out_of_stock_items,
      (SELECT COUNT(*) FROM warehouses WHERE status = 'active') AS total_warehouses,
      (SELECT COUNT(*) FROM purchase_orders WHERE status IN ('draft', 'pending', 'approved')) AS pending_purchase_orders
  `);

  // Category inventory distribution (for donut / bar chart)
  const [categoryDistribution] = await pool.query(`
    SELECT c.id, c.name, c.code,
           COUNT(DISTINCT p.id) AS product_count,
           COALESCE(SUM(i.quantity), 0) AS total_quantity,
           COALESCE(SUM(i.quantity * p.unit_price), 0) AS total_value
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    LEFT JOIN inventory i ON i.product_id = p.id
    GROUP BY c.id, c.name, c.code
    ORDER BY total_quantity DESC
  `);

  // Stock movement trend (last 14 days grouped by day)
  const [movementTrends] = await pool.query(`
    SELECT
      DATE_FORMAT(movement_date, '%Y-%m-%d') AS date,
      DATE_FORMAT(movement_date, '%b %d') AS label,
      COALESCE(SUM(CASE WHEN movement_type = 'IN' THEN quantity ELSE 0 END), 0) AS stock_in,
      COALESCE(SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE 0 END), 0) AS stock_out,
      COALESCE(SUM(CASE WHEN movement_type = 'TRANSFER' THEN quantity ELSE 0 END), 0) AS transfers,
      COUNT(*) AS movement_count
    FROM stock_movements
    WHERE movement_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
    GROUP BY DATE_FORMAT(movement_date, '%Y-%m-%d'), DATE_FORMAT(movement_date, '%b %d')
    ORDER BY date ASC
  `);

  // Recent stock activities
  const [recentMovements] = await pool.query(`
    SELECT sm.id, sm.reference_no, sm.movement_type, sm.quantity,
           sm.previous_quantity, sm.new_quantity, sm.reason, sm.movement_date,
           p.name AS product_name, p.sku,
           sw.name AS source_warehouse, sw.code AS source_warehouse_code,
           dw.name AS destination_warehouse, dw.code AS destination_warehouse_code,
           u.full_name AS performed_by_name
    FROM stock_movements sm
    INNER JOIN products p ON p.id = sm.product_id
    LEFT JOIN warehouses sw ON sw.id = sm.source_warehouse_id
    LEFT JOIN warehouses dw ON dw.id = sm.destination_warehouse_id
    INNER JOIN users u ON u.id = sm.performed_by
    ORDER BY sm.movement_date DESC, sm.id DESC
    LIMIT 8
  `);

  // Low stock & out of stock alerts
  const [lowStockAlerts] = await pool.query(`
    SELECT i.id, i.quantity, COALESCE(i.min_stock_level, p.min_stock_level) AS min_stock_level,
           i.bin_location,
           p.id AS product_id, p.name AS product_name, p.sku, p.unit_of_measure,
           w.id AS warehouse_id, w.name AS warehouse_name, w.code AS warehouse_code,
           c.name AS category_name,
           CASE WHEN i.quantity = 0 THEN 'out_of_stock' ELSE 'low_stock' END AS stock_status
    FROM inventory i
    INNER JOIN products p ON p.id = i.product_id
    INNER JOIN warehouses w ON w.id = i.warehouse_id
    INNER JOIN categories c ON c.id = p.category_id
    WHERE i.quantity <= COALESCE(i.min_stock_level, p.min_stock_level)
    ORDER BY i.quantity ASC, (COALESCE(i.min_stock_level, p.min_stock_level) - i.quantity) DESC
    LIMIT 8
  `);

  // Recent purchase orders
  const [recentPurchaseOrders] = await pool.query(`
    SELECT po.id, po.po_number, po.status, po.order_date, po.expected_date,
           po.total_amount, s.company_name AS supplier_name,
           w.name AS warehouse_name, w.code AS warehouse_code,
           (SELECT COUNT(*) FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS item_count
    FROM purchase_orders po
    INNER JOIN suppliers s ON s.id = po.supplier_id
    INNER JOIN warehouses w ON w.id = po.warehouse_id
    ORDER BY po.created_at DESC
    LIMIT 6
  `);

  // Warehouse stock summary with utilization
  const [warehouseSummary] = await pool.query(`
    SELECT w.id, w.name, w.code, w.city, w.status, w.capacity_units,
           COUNT(DISTINCT i.product_id) AS sku_count,
           COALESCE(SUM(i.quantity), 0) AS total_units,
           COALESCE(SUM(i.quantity * p.unit_price), 0) AS total_value,
           ROUND(LEAST(100, (COALESCE(SUM(i.quantity), 0) / NULLIF(w.capacity_units, 0)) * 100), 1) AS utilization_pct
    FROM warehouses w
    LEFT JOIN inventory i ON i.warehouse_id = w.id
    LEFT JOIN products p ON p.id = i.product_id
    GROUP BY w.id, w.name, w.code, w.city, w.status, w.capacity_units
    ORDER BY total_units DESC
  `);

  return sendSuccess(res, {
    data: {
      stats,
      categoryDistribution,
      movementTrends,
      recentMovements,
      lowStockAlerts,
      recentPurchaseOrders,
      warehouseSummary,
    },
  });
}

module.exports = { getDashboard };
