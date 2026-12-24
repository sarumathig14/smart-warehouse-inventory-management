const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const { env, validateDbConfig } = require('../config/env');
const { formatDbError } = require('../config/db');

async function seedSampleData(connection) {
  // Only seed rich initial operational data if the catalog is currently empty
  const [[{ cnt: categoryCount }]] = await connection.query('SELECT COUNT(*) AS cnt FROM categories');
  const [[{ cnt: warehouseCount }]] = await connection.query('SELECT COUNT(*) AS cnt FROM warehouses');
  const [[{ cnt: productCount }]] = await connection.query('SELECT COUNT(*) AS cnt FROM products');

  // Ensure demo manager & staff users exist (idempotent)
  const [roleRows] = await connection.query('SELECT id, name FROM roles');
  const roleMap = Object.fromEntries(roleRows.map((r) => [r.name, r.id]));

  const demoUsers = [
    {
      full_name: 'Priya Sharma',
      email: 'manager@smartwarehouse.local',
      password: 'Manager@12345',
      role: 'warehouse_manager',
      phone: '+91-9820044556',
      department: 'Logistics & Planning',
    },
    {
      full_name: 'Rohan Verma',
      email: 'staff@smartwarehouse.local',
      password: 'Staff@12345',
      role: 'staff',
      phone: '+91-9811077889',
      department: 'Warehouse Operations',
    },
  ];

  for (const u of demoUsers) {
    const [existing] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [u.email]);
    if (existing.length === 0 && roleMap[u.role]) {
      const hash = await bcrypt.hash(u.password, 12);
      await connection.query(
        `INSERT INTO users (full_name, email, password_hash, role_id, phone, department, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [u.full_name, u.email, hash, roleMap[u.role], u.phone, u.department]
      );
    }
  }

  if (categoryCount > 0 || warehouseCount > 0 || productCount > 0) {
    console.log('Existing operational data detected — skipping sample seed to preserve your records.');
    return;
  }

  console.log('Seeding initial categories, warehouses, products, inventory, suppliers, POs, and movements...');

  // Categories
  const categories = [
    ['Electronics & Sensors', 'ELEC', 'Industrial sensors, barcode scanners, RFID readers, and IoT hardware'],
    ['Packaging Materials', 'PKG', 'Corrugated boxes, pallets, stretch film, and protective cushioning'],
    ['Safety Equipment', 'SAFE', 'Personal protective equipment, helmets, vests, and fire safety gear'],
    ['Heavy Machinery Parts', 'MACH', 'Motors, bearings, drive belts, hydraulic fittings, and spare kits'],
    ['Storage & Racking', 'STOR', 'Industrial bins, cantilever shelves, rack labels, and pallet jacks'],
    ['Electrical Supplies', 'EWS', 'Armored cables, circuit breakers, LED high-bay lights, and switchgear'],
  ];
  for (const c of categories) {
    await connection.query(
      'INSERT IGNORE INTO categories (name, code, description) VALUES (?, ?, ?)',
      c
    );
  }
  const [catRows] = await connection.query('SELECT id, code FROM categories');
  const catMap = Object.fromEntries(catRows.map((r) => [r.code, r.id]));

  // Warehouses
  const warehouses = [
    ['Central Distribution Hub', 'WH-BLR-01', 'Plot 42, Peenya Industrial Area Phase II', 'Bengaluru', 'Karnataka', 'India', 'Arjun Mehta', '+91-9845011223', 15000, 'active'],
    ['West Coast Logistics Center', 'WH-MUM-02', 'Sector 8, Bhiwandi Freight Corridor', 'Mumbai', 'Maharashtra', 'India', 'Priya Sharma', '+91-9820044556', 12000, 'active'],
    ['North Regional Depot', 'WH-DEL-03', 'NH-48 Logistics Park, Bilaspur', 'Gurugram', 'Haryana', 'India', 'Rohan Verma', '+91-9811077889', 9500, 'active'],
    ['South Port Fulfillment', 'WH-CHN-04', 'Block C, Oragadam SIPCOT Industrial Park', 'Chennai', 'Tamil Nadu', 'India', 'Meera Krishnan', '+91-9840033445', 8000, 'maintenance'],
  ];
  for (const w of warehouses) {
    await connection.query(
      `INSERT IGNORE INTO warehouses
       (name, code, location, city, state, country, manager_name, contact_phone, capacity_units, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      w
    );
  }
  const [whRows] = await connection.query('SELECT id, code FROM warehouses');
  const whMap = Object.fromEntries(whRows.map((r) => [r.code, r.id]));

  // Suppliers
  const suppliers = [
    ['Apex Industrial Automation Pvt Ltd', 'Vikram Rao', 'sales@apexautomation.example', '+91-80-41122334', '14 Electronic City Phase I', 'Bengaluru', '29AABCA1234F1Z5', 5, 'active', 'Primary supplier for barcode scanners and IoT sensors.'],
    ['PackRight Solutions LLP', 'Sneha Kulkarni', 'orders@packright.example', '+91-22-25443322', '77 MIDC Industrial Estate', 'Mumbai', '27AADFP5678G1Z2', 3, 'active', 'High-volume packaging materials with next-week SLA.'],
    ['SafeGuard Pro Equipment', 'Karan Singh', 'support@safeguardpro.example', '+91-124-4099887', '209 Udyog Vihar Phase IV', 'Gurugram', '06AAECS9012H1Z8', 7, 'active', 'Certified PPE and warehouse safety vendor.'],
    ['Metro Electricals & Drives', 'Deepa Nair', 'b2b@metroelectricals.example', '+91-44-28114455', '88 Guindy Industrial Estate', 'Chennai', '33AAECM3456J1Z1', 6, 'active', 'Motors, VFD drives, and high-bay LED lighting.'],
    ['SteelFrame Racking Systems', 'Nikhil Joshi', 'info@steelframe.example', '+91-20-66221100', '31 Chakan MIDC Phase II', 'Pune', '27AABCS7890K1Z3', 10, 'active', 'Heavy-duty steel shelving and pallet racking.'],
  ];
  for (const s of suppliers) {
    await connection.query(
      `INSERT IGNORE INTO suppliers
       (company_name, contact_person, email, phone, address, city, tax_id, lead_time_days, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      s
    );
  }
  const [supRows] = await connection.query('SELECT id, company_name FROM suppliers');

  // Products: [name, sku, desc, catCode, uom, unit_price, min_stock, status]
  const products = [
    ['Handheld Laser Barcode Scanner Pro', 'SKU-EL-1001', '2D wireless barcode scanner with USB cradle and 40m range', 'ELEC', 'pcs', 4850.00, 25, 'active'],
    ['UHF RFID Gate Antenna Panel', 'SKU-EL-1002', 'Long-range warehouse dock door RFID tracking panel', 'ELEC', 'pcs', 16500.00, 8, 'active'],
    ['IoT Temp & Humidity Sensor Node', 'SKU-EL-1003', 'LoRaWAN cold-chain environmental monitoring sensor', 'ELEC', 'pcs', 2400.00, 30, 'active'],
    ['Heavy-Duty 5-Ply Corrugated Box (L)', 'SKU-PK-2001', '60x45x40cm reinforced export shipping carton', 'PKG', 'box', 92.00, 250, 'active'],
    ['Stretch Wrap Film Roll (23 Micron)', 'SKU-PK-2002', '500mm x 300m machine-grade clear pallet wrap', 'PKG', 'roll', 640.00, 80, 'active'],
    ['Heat-Treated Euro Wooden Pallet', 'SKU-PK-2003', '1200x800mm ISPM-15 certified forklift pallet', 'PKG', 'pcs', 1180.00, 60, 'active'],
    ['High-Visibility Safety Vest (EN20471)', 'SKU-SF-3001', 'Breathable fluorescent yellow reflective vest', 'SAFE', 'pcs', 340.00, 100, 'active'],
    ['Industrial Hard Hat Type II', 'SKU-SF-3002', 'Ratchet-suspension ABS safety helmet with chin strap', 'SAFE', 'pcs', 520.00, 60, 'active'],
    ['Cut-Resistant Nitrile Gloves (Pair)', 'SKU-SF-3003', 'Level-5 ANSI cut protection grip gloves', 'SAFE', 'pair', 185.00, 150, 'active'],
    ['3HP Three-Phase Induction Motor', 'SKU-MC-4001', '1440 RPM IE3 energy-efficient conveyor motor', 'MACH', 'pcs', 18900.00, 10, 'active'],
    ['Deep Groove Ball Bearing 6205-2RS', 'SKU-MC-4002', 'Sealed industrial bearing for conveyor rollers', 'MACH', 'pcs', 390.00, 120, 'active'],
    ['Stackable ESD Storage Bin (40L)', 'SKU-ST-5001', 'Anti-static polypropylene picking bin with divider', 'STOR', 'pcs', 610.00, 90, 'active'],
    ['Hydraulic Pallet Jack (2.5 Ton)', 'SKU-ST-5002', 'Polyurethane wheel heavy-duty manual pallet truck', 'STOR', 'pcs', 24500.00, 6, 'active'],
    ['150W High-Bay LED Warehouse Light', 'SKU-EW-6001', 'IP65 dustproof 21,000 lumen overhead luminaire', 'EWS', 'pcs', 3250.00, 40, 'active'],
  ];

  for (const p of products) {
    await connection.query(
      `INSERT IGNORE INTO products
       (name, sku, description, category_id, unit_of_measure, unit_price, min_stock_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [p[0], p[1], p[2], catMap[p[3]], p[4], p[5], p[6], p[7]]
    );
  }
  const [prodRows] = await connection.query('SELECT id, sku, unit_price FROM products');
  const prodMap = Object.fromEntries(prodRows.map((r) => [r.sku, r]));

  // Inventory across warehouses (includes healthy, low-stock, and out-of-stock records)
  const inventorySeed = [
    ['SKU-EL-1001', 'WH-BLR-01', 64, 20, 'A-01-01'],
    ['SKU-EL-1001', 'WH-MUM-02', 14, 20, 'A-02-04'], // low stock
    ['SKU-EL-1002', 'WH-BLR-01', 12, 8, 'A-01-03'],
    ['SKU-EL-1002', 'WH-DEL-03', 3, 6, 'B-01-02'],   // low stock
    ['SKU-EL-1003', 'WH-BLR-01', 0, 25, 'A-03-01'],  // out of stock
    ['SKU-EL-1003', 'WH-MUM-02', 48, 25, 'A-03-02'],
    ['SKU-PK-2001', 'WH-BLR-01', 1240, 250, 'C-01-01'],
    ['SKU-PK-2001', 'WH-MUM-02', 890, 250, 'C-01-02'],
    ['SKU-PK-2001', 'WH-DEL-03', 180, 250, 'C-02-01'], // low stock
    ['SKU-PK-2002', 'WH-BLR-01', 145, 80, 'C-03-01'],
    ['SKU-PK-2002', 'WH-MUM-02', 52, 80, 'C-03-02'],   // low stock
    ['SKU-PK-2003', 'WH-BLR-01', 210, 60, 'D-01-01'],
    ['SKU-PK-2003', 'WH-DEL-03', 95, 60, 'D-01-02'],
    ['SKU-SF-3001', 'WH-BLR-01', 260, 100, 'E-01-01'],
    ['SKU-SF-3001', 'WH-MUM-02', 135, 100, 'E-01-02'],
    ['SKU-SF-3002', 'WH-DEL-03', 78, 60, 'E-02-01'],
    ['SKU-SF-3003', 'WH-BLR-01', 0, 150, 'E-03-01'],   // out of stock
    ['SKU-SF-3003', 'WH-MUM-02', 220, 150, 'E-03-02'],
    ['SKU-MC-4001', 'WH-BLR-01', 18, 10, 'F-01-01'],
    ['SKU-MC-4001', 'WH-CHN-04', 5, 8, 'F-01-02'],     // low stock
    ['SKU-MC-4002', 'WH-BLR-01', 340, 120, 'F-02-01'],
    ['SKU-MC-4002', 'WH-DEL-03', 190, 120, 'F-02-02'],
    ['SKU-ST-5001', 'WH-BLR-01', 165, 90, 'G-01-01'],
    ['SKU-ST-5001', 'WH-MUM-02', 112, 90, 'G-01-02'],
    ['SKU-ST-5002', 'WH-BLR-01', 9, 6, 'G-02-01'],
    ['SKU-ST-5002', 'WH-DEL-03', 4, 6, 'G-02-02'],     // low stock
    ['SKU-EW-6001', 'WH-BLR-01', 72, 40, 'H-01-01'],
    ['SKU-EW-6001', 'WH-MUM-02', 44, 40, 'H-01-02'],
  ];

  for (const [sku, whCode, qty, minLvl, bin] of inventorySeed) {
    await connection.query(
      `INSERT IGNORE INTO inventory (product_id, warehouse_id, quantity, min_stock_level, bin_location, last_restocked_at)
       VALUES (?, ?, ?, ?, ?, NOW() - INTERVAL 3 DAY)`,
      [prodMap[sku].id, whMap[whCode], qty, minLvl, bin]
    );
  }

  // Get admin user id
  const [adminRows] = await connection.query(
    'SELECT u.id FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.name = "admin" ORDER BY u.id ASC LIMIT 1'
  );
  const adminId = adminRows[0].id;

  // Seed historical Purchase Orders
  const poSeeds = [
    {
      po_number: 'PO-2026-1001',
      supplier_id: supRows[0].id,
      warehouse_id: whMap['WH-BLR-01'],
      status: 'received',
      daysAgo: 18,
      expectedDaysAgo: 12,
      items: [
        { sku: 'SKU-EL-1001', qty: 40 },
        { sku: 'SKU-EL-1002', qty: 10 },
      ],
      notes: 'Quarterly electronics replenishment completed on time.',
    },
    {
      po_number: 'PO-2026-1002',
      supplier_id: supRows[1].id,
      warehouse_id: whMap['WH-MUM-02'],
      status: 'approved',
      daysAgo: 5,
      expectedDaysAgo: -3,
      items: [
        { sku: 'SKU-PK-2001', qty: 500 },
        { sku: 'SKU-PK-2002', qty: 60 },
      ],
      notes: 'Approved for dispatch to West Coast Logistics Center.',
    },
    {
      po_number: 'PO-2026-1003',
      supplier_id: supRows[2].id,
      warehouse_id: whMap['WH-BLR-01'],
      status: 'pending',
      daysAgo: 2,
      expectedDaysAgo: -5,
      items: [
        { sku: 'SKU-SF-3003', qty: 250 },
        { sku: 'SKU-SF-3001', qty: 80 },
      ],
      notes: 'Urgent restock for out-of-stock nitrile gloves.',
    },
    {
      po_number: 'PO-2026-1004',
      supplier_id: supRows[3].id,
      warehouse_id: whMap['WH-DEL-03'],
      status: 'pending',
      daysAgo: 1,
      expectedDaysAgo: -6,
      items: [
        { sku: 'SKU-EW-6001', qty: 30 },
        { sku: 'SKU-MC-4001', qty: 6 },
      ],
      notes: 'North Regional Depot lighting and drive upgrade.',
    },
  ];

  for (const po of poSeeds) {
    let subtotal = 0;
    const computedItems = po.items.map((it) => {
      const prod = prodMap[it.sku];
      const lineTotal = Number((prod.unit_price * it.qty).toFixed(2));
      subtotal += lineTotal;
      return {
        product_id: prod.id,
        qty: it.qty,
        unit_price: prod.unit_price,
        line_total: lineTotal,
        received_qty: po.status === 'received' ? it.qty : 0,
      };
    });
    const taxRate = 18.0;
    const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    const [poResult] = await connection.query(
      `INSERT IGNORE INTO purchase_orders
       (po_number, supplier_id, warehouse_id, status, order_date, expected_date, received_date,
        subtotal, tax_rate, tax_amount, total_amount, notes, created_by, approved_by, received_by)
       VALUES (?, ?, ?, ?, CURDATE() - INTERVAL ? DAY, CURDATE() - INTERVAL ? DAY, ?,
        ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        po.po_number,
        po.supplier_id,
        po.warehouse_id,
        po.status,
        po.daysAgo,
        po.expectedDaysAgo,
        po.status === 'received' ? new Date(Date.now() - 11 * 86400000) : null,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        po.notes,
        adminId,
        ['approved', 'received'].includes(po.status) ? adminId : null,
        po.status === 'received' ? adminId : null,
      ]
    );

    if (poResult.insertId) {
      for (const item of computedItems) {
        await connection.query(
          `INSERT IGNORE INTO purchase_order_items
           (purchase_order_id, product_id, quantity, received_quantity, unit_price, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [poResult.insertId, item.product_id, item.qty, item.received_qty, item.unit_price, item.line_total]
        );
      }
    }
  }

  // Seed Stock Movements for rich trend charts & activity feeds (spanning past 14 days)
  const movementSeeds = [
    ['MOV-2026-0001', 'IN', 'SKU-EL-1001', null, 'WH-BLR-01', 40, 24, 64, 13, 'Purchase order PO-2026-1001 receipt'],
    ['MOV-2026-0002', 'IN', 'SKU-PK-2001', null, 'WH-BLR-01', 600, 640, 1240, 12, 'Vendor replenishment'],
    ['MOV-2026-0003', 'OUT', 'SKU-PK-2001', 'WH-MUM-02', null, 180, 1070, 890, 10, 'Customer dispatch order #SO-441'],
    ['MOV-2026-0004', 'TRANSFER', 'SKU-EL-1001', 'WH-BLR-01', 'WH-MUM-02', 10, 74, 64, 9, 'Regional stock rebalancing'],
    ['MOV-2026-0005', 'IN', 'SKU-MC-4002', null, 'WH-BLR-01', 200, 140, 340, 8, 'Scheduled maintenance spares'],
    ['MOV-2026-0006', 'OUT', 'SKU-SF-3003', 'WH-BLR-01', null, 150, 150, 0, 7, 'Plant safety allocation'],
    ['MOV-2026-0007', 'IN', 'SKU-ST-5001', null, 'WH-MUM-02', 80, 32, 112, 6, 'New picking aisle expansion'],
    ['MOV-2026-0008', 'OUT', 'SKU-EL-1003', 'WH-BLR-01', null, 28, 28, 0, 5, 'Cold-chain rollout deployment'],
    ['MOV-2026-0009', 'IN', 'SKU-PK-2002', null, 'WH-BLR-01', 90, 55, 145, 4, 'Monthly wrap restock'],
    ['MOV-2026-0010', 'OUT', 'SKU-EW-6001', 'WH-MUM-02', null, 16, 60, 44, 3, 'Bay 4 lighting retrofit'],
    ['MOV-2026-0011', 'ADJUSTMENT', 'SKU-PK-2001', null, 'WH-DEL-03', -20, 200, 180, 2, 'Cycle count variance adjustment'],
    ['MOV-2026-0012', 'IN', 'SKU-SF-3001', null, 'WH-BLR-01', 120, 140, 260, 1, 'Seasonal workforce onboarding'],
  ];

  for (const m of movementSeeds) {
    const [ref, type, sku, srcWh, dstWh, qty, prevQty, newQty, daysAgo, reason] = m;
    await connection.query(
      `INSERT IGNORE INTO stock_movements
       (reference_no, movement_type, product_id, source_warehouse_id, destination_warehouse_id,
        quantity, previous_quantity, new_quantity, unit_cost, reason, performed_by, movement_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW() - INTERVAL ? DAY)`,
      [
        ref,
        type,
        prodMap[sku].id,
        srcWh ? whMap[srcWh] : null,
        dstWh ? whMap[dstWh] : null,
        qty,
        prevQty,
        newQty,
        prodMap[sku].unit_price,
        reason,
        adminId,
        daysAgo,
      ]
    );
  }

  // Seed Notifications
  const notifications = [
    ['out_of_stock', 'Out of Stock: IoT Temp & Humidity Sensor Node', 'Central Distribution Hub (WH-BLR-01) has 0 units remaining (minimum: 25).', 'danger', 'inventory', null],
    ['out_of_stock', 'Out of Stock: Cut-Resistant Nitrile Gloves', 'Central Distribution Hub (WH-BLR-01) has 0 units remaining. PO-2026-1003 is pending approval.', 'danger', 'inventory', null],
    ['low_stock', 'Low Stock: Handheld Laser Barcode Scanner Pro', 'West Coast Logistics Center (WH-MUM-02) is at 14 units (minimum: 20).', 'warning', 'inventory', null],
    ['low_stock', 'Low Stock: Heavy-Duty 5-Ply Corrugated Box (L)', 'North Regional Depot (WH-DEL-03) is at 180 boxes (minimum: 250).', 'warning', 'inventory', null],
    ['purchase_order', 'Purchase Order Awaiting Approval', 'PO-2026-1003 from SafeGuard Pro Equipment requires manager approval.', 'info', 'purchase_order', null],
  ];

  for (const n of notifications) {
    await connection.query(
      `INSERT INTO notifications (user_id, type, title, message, severity, related_entity, related_id)
       VALUES (NULL, ?, ?, ?, ?, ?, ?)`,
      n
    );
  }

  console.log('Initial sample warehouse data seeded successfully.');
}

if (require.main === module) {
  (async () => {
    validateDbConfig();
    let conn;
    try {
      conn = await mysql.createConnection({
        host: env.db.host,
        port: env.db.port,
        user: env.db.user,
        password: env.db.password,
        database: env.db.database,
        allowPublicKeyRetrieval: true,
      });
      await seedSampleData(conn);
      process.exit(0);
    } catch (err) {
      console.error('[Seed Failed]', formatDbError(err));
      process.exit(1);
    } finally {
      if (conn) await conn.end();
    }
  })();
}

module.exports = { seedSampleData };
