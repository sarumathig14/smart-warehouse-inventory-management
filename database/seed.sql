-- Smart Warehouse Inventory and Stock Intelligence Management System
-- Optional reference seed SQL for manual inspection in MySQL Workbench.
-- Recommended: run `npm run db:init` inside the backend folder instead, which
-- securely hashes passwords with bcrypt and avoids duplicate inserts.

USE `smart_warehouse`;

INSERT IGNORE INTO `roles` (`name`, `display_name`, `description`) VALUES
  ('admin', 'Administrator', 'Full system access including user management and settings'),
  ('warehouse_manager', 'Warehouse Manager', 'Manage inventory, products, warehouses, stock movements, suppliers, purchase orders, and reports'),
  ('staff', 'Warehouse Staff', 'Perform stock operations, view inventory, and receive approved purchase orders'),
  ('viewer', 'Analyst / Viewer', 'Read-only access to dashboards, inventory, and reports');

INSERT IGNORE INTO `categories` (`name`, `code`, `description`) VALUES
  ('Electronics & Sensors', 'ELEC', 'Industrial sensors, scanners, and electronic hardware'),
  ('Packaging Materials', 'PKG', 'Corrugated boxes, pallets, stretch film, and protective wraps'),
  ('Safety Equipment', 'SAFE', 'PPE, helmets, gloves, vests, and fire safety gear'),
  ('Heavy Machinery Parts', 'MACH', 'Motors, bearings, belts, hydraulic fittings, and spares'),
  ('Storage & Racking', 'STOR', 'Bins, shelving units, labels, and barcode accessories'),
  ('Electrical Supplies', 'EWS', 'Cables, switches, breakers, and lighting fixtures');

INSERT IGNORE INTO `warehouses` (`name`, `code`, `location`, `city`, `state`, `country`, `manager_name`, `contact_phone`, `capacity_units`, `status`) VALUES
  ('Central Distribution Hub', 'WH-BLR-01', 'Plot 42, Peenya Industrial Area Phase II', 'Bengaluru', 'Karnataka', 'India', 'Arjun Mehta', '+91-9845011223', 15000, 'active'),
  ('West Coast Logistics Center', 'WH-MUM-02', 'Sector 8, Bhiwandi Freight Corridor', 'Mumbai', 'Maharashtra', 'India', 'Priya Sharma', '+91-9820044556', 12000, 'active'),
  ('North Regional Depot', 'WH-DEL-03', 'NH-48 Logistics Park, Bilaspur', 'Gurugram', 'Haryana', 'India', 'Rohan Verma', '+91-9811077889', 9500, 'active');

INSERT IGNORE INTO `suppliers` (`company_name`, `contact_person`, `email`, `phone`, `address`, `city`, `tax_id`, `lead_time_days`, `status`) VALUES
  ('Apex Industrial Automation Pvt Ltd', 'Vikram Rao', 'sales@apexautomation.example', '+91-80-41122334', '14 Electronic City Phase I', 'Bengaluru', '29AABCA1234F1Z5', 5, 'active'),
  ('PackRight Solutions LLP', 'Sneha Kulkarni', 'orders@packright.example', '+91-22-25443322', '77 MIDC Industrial Estate', 'Mumbai', '27AADFP5678G1Z2', 3, 'active'),
  ('SafeGuard Pro Equipment', 'Karan Singh', 'support@safeguardpro.example', '+91-124-4099887', '209 Udyog Vihar Phase IV', 'Gurugram', '06AAECS9012H1Z8', 7, 'active'),
  ('Metro Electricals & Drives', 'Deepa Nair', 'b2b@metroelectricals.example', '+91-44-28114455', '88 Guindy Industrial Estate', 'Chennai', '33AAECM3456J1Z1', 6, 'active');
