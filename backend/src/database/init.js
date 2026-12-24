const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { env, validateDbConfig } = require('../config/env');
const { formatDbError } = require('../config/db');
const { seedSampleData } = require('./seed');

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS \`roles\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(50) NOT NULL,
    \`display_name\` VARCHAR(100) NOT NULL,
    \`description\` VARCHAR(255) DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_roles_name\` (\`name\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`users\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`full_name\` VARCHAR(120) NOT NULL,
    \`email\` VARCHAR(150) NOT NULL,
    \`password_hash\` VARCHAR(255) NOT NULL,
    \`role_id\` INT UNSIGNED NOT NULL,
    \`phone\` VARCHAR(30) DEFAULT NULL,
    \`department\` VARCHAR(100) DEFAULT 'Operations',
    \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
    \`last_login_at\` DATETIME DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_users_email\` (\`email\`),
    KEY \`idx_users_role_id\` (\`role_id\`),
    KEY \`idx_users_active\` (\`is_active\`),
    CONSTRAINT \`fk_users_role\` FOREIGN KEY (\`role_id\`) REFERENCES \`roles\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`categories\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(100) NOT NULL,
    \`code\` VARCHAR(30) NOT NULL,
    \`description\` TEXT DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_categories_name\` (\`name\`),
    UNIQUE KEY \`uq_categories_code\` (\`code\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`warehouses\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(120) NOT NULL,
    \`code\` VARCHAR(30) NOT NULL,
    \`location\` VARCHAR(180) NOT NULL,
    \`city\` VARCHAR(80) DEFAULT NULL,
    \`state\` VARCHAR(80) DEFAULT NULL,
    \`country\` VARCHAR(80) NOT NULL DEFAULT 'India',
    \`manager_name\` VARCHAR(120) DEFAULT NULL,
    \`contact_phone\` VARCHAR(30) DEFAULT NULL,
    \`capacity_units\` INT UNSIGNED NOT NULL DEFAULT 10000,
    \`status\` ENUM('active', 'maintenance', 'inactive') NOT NULL DEFAULT 'active',
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_warehouses_code\` (\`code\`),
    KEY \`idx_warehouses_status\` (\`status\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`products\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(160) NOT NULL,
    \`sku\` VARCHAR(60) NOT NULL,
    \`description\` TEXT DEFAULT NULL,
    \`category_id\` INT UNSIGNED NOT NULL,
    \`unit_of_measure\` VARCHAR(30) NOT NULL DEFAULT 'pcs',
    \`unit_price\` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    \`min_stock_level\` INT UNSIGNED NOT NULL DEFAULT 10,
    \`status\` ENUM('active', 'inactive', 'discontinued') NOT NULL DEFAULT 'active',
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_products_sku\` (\`sku\`),
    KEY \`idx_products_category_id\` (\`category_id\`),
    KEY \`idx_products_status\` (\`status\`),
    KEY \`idx_products_name\` (\`name\`),
    CONSTRAINT \`fk_products_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`inventory\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`product_id\` INT UNSIGNED NOT NULL,
    \`warehouse_id\` INT UNSIGNED NOT NULL,
    \`quantity\` INT NOT NULL DEFAULT 0,
    \`min_stock_level\` INT UNSIGNED DEFAULT NULL,
    \`bin_location\` VARCHAR(50) DEFAULT NULL,
    \`last_restocked_at\` DATETIME DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_inventory_product_warehouse\` (\`product_id\`, \`warehouse_id\`),
    KEY \`idx_inventory_warehouse\` (\`warehouse_id\`),
    KEY \`idx_inventory_quantity\` (\`quantity\`),
    CONSTRAINT \`chk_inventory_quantity_non_negative\` CHECK (\`quantity\` >= 0),
    CONSTRAINT \`fk_inventory_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT \`fk_inventory_warehouse\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`suppliers\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`company_name\` VARCHAR(160) NOT NULL,
    \`contact_person\` VARCHAR(120) DEFAULT NULL,
    \`email\` VARCHAR(150) DEFAULT NULL,
    \`phone\` VARCHAR(30) DEFAULT NULL,
    \`address\` VARCHAR(255) DEFAULT NULL,
    \`city\` VARCHAR(80) DEFAULT NULL,
    \`tax_id\` VARCHAR(60) DEFAULT NULL,
    \`lead_time_days\` INT UNSIGNED NOT NULL DEFAULT 7,
    \`status\` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    \`notes\` TEXT DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_suppliers_email\` (\`email\`),
    KEY \`idx_suppliers_company\` (\`company_name\`),
    KEY \`idx_suppliers_status\` (\`status\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`purchase_orders\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`po_number\` VARCHAR(50) NOT NULL,
    \`supplier_id\` INT UNSIGNED NOT NULL,
    \`warehouse_id\` INT UNSIGNED NOT NULL,
    \`status\` ENUM('draft', 'pending', 'approved', 'received', 'cancelled') NOT NULL DEFAULT 'pending',
    \`order_date\` DATE NOT NULL,
    \`expected_date\` DATE DEFAULT NULL,
    \`received_date\` DATETIME DEFAULT NULL,
    \`subtotal\` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    \`tax_rate\` DECIMAL(5, 2) NOT NULL DEFAULT 18.00,
    \`tax_amount\` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    \`total_amount\` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    \`notes\` TEXT DEFAULT NULL,
    \`created_by\` INT UNSIGNED NOT NULL,
    \`approved_by\` INT UNSIGNED DEFAULT NULL,
    \`received_by\` INT UNSIGNED DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_purchase_orders_po_number\` (\`po_number\`),
    KEY \`idx_po_supplier\` (\`supplier_id\`),
    KEY \`idx_po_warehouse\` (\`warehouse_id\`),
    KEY \`idx_po_status\` (\`status\`),
    KEY \`idx_po_order_date\` (\`order_date\`),
    CONSTRAINT \`fk_po_supplier\` FOREIGN KEY (\`supplier_id\`) REFERENCES \`suppliers\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_po_warehouse\` FOREIGN KEY (\`warehouse_id\`) REFERENCES \`warehouses\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_po_created_by\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_po_approved_by\` FOREIGN KEY (\`approved_by\`) REFERENCES \`users\` (\`id\`)
      ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT \`fk_po_received_by\` FOREIGN KEY (\`received_by\`) REFERENCES \`users\` (\`id\`)
      ON UPDATE CASCADE ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`purchase_order_items\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`purchase_order_id\` INT UNSIGNED NOT NULL,
    \`product_id\` INT UNSIGNED NOT NULL,
    \`quantity\` INT UNSIGNED NOT NULL,
    \`received_quantity\` INT UNSIGNED NOT NULL DEFAULT 0,
    \`unit_price\` DECIMAL(12, 2) NOT NULL,
    \`line_total\` DECIMAL(14, 2) NOT NULL,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_po_items_order_product\` (\`purchase_order_id\`, \`product_id\`),
    KEY \`idx_po_items_product\` (\`product_id\`),
    CONSTRAINT \`fk_po_items_order\` FOREIGN KEY (\`purchase_order_id\`) REFERENCES \`purchase_orders\` (\`id\`)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT \`fk_po_items_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`stock_movements\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`reference_no\` VARCHAR(50) NOT NULL,
    \`movement_type\` ENUM('IN', 'OUT', 'TRANSFER', 'ADJUSTMENT') NOT NULL,
    \`product_id\` INT UNSIGNED NOT NULL,
    \`source_warehouse_id\` INT UNSIGNED DEFAULT NULL,
    \`destination_warehouse_id\` INT UNSIGNED DEFAULT NULL,
    \`quantity\` INT NOT NULL,
    \`previous_quantity\` INT NOT NULL DEFAULT 0,
    \`new_quantity\` INT NOT NULL DEFAULT 0,
    \`unit_cost\` DECIMAL(12, 2) DEFAULT NULL,
    \`reason\` VARCHAR(255) DEFAULT NULL,
    \`notes\` TEXT DEFAULT NULL,
    \`performed_by\` INT UNSIGNED NOT NULL,
    \`purchase_order_id\` INT UNSIGNED DEFAULT NULL,
    \`movement_date\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_stock_movements_ref\` (\`reference_no\`),
    KEY \`idx_sm_type\` (\`movement_type\`),
    KEY \`idx_sm_product\` (\`product_id\`),
    KEY \`idx_sm_source_wh\` (\`source_warehouse_id\`),
    KEY \`idx_sm_dest_wh\` (\`destination_warehouse_id\`),
    KEY \`idx_sm_date\` (\`movement_date\`),
    KEY \`idx_sm_po\` (\`purchase_order_id\`),
    CONSTRAINT \`fk_sm_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_sm_source_wh\` FOREIGN KEY (\`source_warehouse_id\`) REFERENCES \`warehouses\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_sm_dest_wh\` FOREIGN KEY (\`destination_warehouse_id\`) REFERENCES \`warehouses\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_sm_user\` FOREIGN KEY (\`performed_by\`) REFERENCES \`users\` (\`id\`)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT \`fk_sm_po\` FOREIGN KEY (\`purchase_order_id\`) REFERENCES \`purchase_orders\` (\`id\`)
      ON UPDATE CASCADE ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS \`notifications\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`user_id\` INT UNSIGNED DEFAULT NULL,
    \`type\` ENUM('low_stock', 'out_of_stock', 'purchase_order', 'stock_movement', 'system') NOT NULL DEFAULT 'system',
    \`title\` VARCHAR(160) NOT NULL,
    \`message\` TEXT NOT NULL,
    \`severity\` ENUM('info', 'warning', 'danger', 'success') NOT NULL DEFAULT 'info',
    \`is_read\` TINYINT(1) NOT NULL DEFAULT 0,
    \`related_entity\` VARCHAR(50) DEFAULT NULL,
    \`related_id\` INT UNSIGNED DEFAULT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    KEY \`idx_notifications_user_read\` (\`user_id\`, \`is_read\`),
    KEY \`idx_notifications_created\` (\`created_at\`),
    CONSTRAINT \`fk_notifications_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
      ON UPDATE CASCADE ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

const DEFAULT_ROLES = [
  {
    name: 'admin',
    display_name: 'Administrator',
    description: 'Full system access including user management and settings',
  },
  {
    name: 'warehouse_manager',
    display_name: 'Warehouse Manager',
    description: 'Manage inventory, products, warehouses, stock movements, suppliers, purchase orders, and reports',
  },
  {
    name: 'staff',
    display_name: 'Warehouse Staff',
    description: 'Perform stock operations, view inventory, and receive approved purchase orders',
  },
  {
    name: 'viewer',
    display_name: 'Analyst / Viewer',
    description: 'Read-only access to dashboards, inventory, and reports',
  },
];

async function initializeDatabase({ seedDemo = true } = {}) {
  let connection;
  try {
    validateDbConfig();

    if (env.db.password === 'YOUR_MYSQL_PASSWORD') {
      throw new Error(
        'Please update DB_PASSWORD in backend/.env with your actual local MySQL password before running npm run db:init.'
      );
    }

    console.log(`Connecting to MySQL server at ${env.db.host}:${env.db.port} as "${env.db.user}"...`);
    connection = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      allowPublicKeyRetrieval: true,
      multipleStatements: false,
    });

    const dbName = env.db.database.replace(/`/g, '');
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE \`${dbName}\``);
    console.log(`Database "${dbName}" is ready.`);

    for (const statement of TABLE_STATEMENTS) {
      await connection.query(statement);
    }
    console.log(`All ${TABLE_STATEMENTS.length} tables and indexes verified.`);

    // Insert default roles idempotently
    for (const role of DEFAULT_ROLES) {
      await connection.query(
        `INSERT INTO roles (name, display_name, description)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           display_name = VALUES(display_name),
           description = VALUES(description)`,
        [role.name, role.display_name, role.description]
      );
    }
    console.log('Default roles verified.');

    // Create default admin user only if not already present
    const [adminRoleRows] = await connection.query('SELECT id FROM roles WHERE name = ? LIMIT 1', ['admin']);
    const adminRoleId = adminRoleRows[0].id;

    const [existingAdmin] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [
      env.defaultAdmin.email.toLowerCase(),
    ]);

    if (existingAdmin.length === 0) {
      const passwordHash = await bcrypt.hash(env.defaultAdmin.password, 12);
      await connection.query(
        `INSERT INTO users (full_name, email, password_hash, role_id, department, is_active)
         VALUES (?, ?, ?, ?, 'Administration', 1)`,
        [env.defaultAdmin.name, env.defaultAdmin.email.toLowerCase(), passwordHash, adminRoleId]
      );
      console.log(`Default administrator created: ${env.defaultAdmin.email}`);
    } else {
      console.log(`Administrator account already exists: ${env.defaultAdmin.email} (preserved).`);
    }

    if (seedDemo) {
      await seedSampleData(connection);
    }

    console.log('Database initialization completed successfully.');
  } catch (err) {
    console.error('\n[DB Init Failed]', formatDbError(err));
    process.exitCode = 1;
    throw err;
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

if (require.main === module) {
  initializeDatabase({ seedDemo: true })
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { initializeDatabase };
