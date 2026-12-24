const { z } = require('zod');

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().email('Enter a valid email address.').max(150),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(100),
  phone: z.string().max(30).optional().or(z.literal('')),
  department: z.string().max(100).optional().or(z.literal('')),
});

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().max(30).optional().or(z.literal('')),
  department: z.string().max(100).optional().or(z.literal('')),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required.'),
  new_password: z.string().min(8, 'New password must be at least 8 characters.').max(100),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required.').max(100),
  code: z.string().trim().min(2, 'Category code is required.').max(30),
  description: z.string().max(1000).optional().or(z.literal('')),
});

const warehouseSchema = z.object({
  name: z.string().trim().min(2, 'Warehouse name is required.').max(120),
  code: z.string().trim().min(2, 'Warehouse code is required.').max(30),
  location: z.string().trim().min(2, 'Location is required.').max(180),
  city: z.string().max(80).optional().or(z.literal('')),
  state: z.string().max(80).optional().or(z.literal('')),
  country: z.string().max(80).optional().or(z.literal('')),
  manager_name: z.string().max(120).optional().or(z.literal('')),
  contact_phone: z.string().max(30).optional().or(z.literal('')),
  capacity_units: z.coerce.number().int().min(1, 'Capacity must be at least 1 unit.'),
  status: z.enum(['active', 'maintenance', 'inactive']).optional(),
});

const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required.').max(160),
  sku: z.string().trim().min(2, 'SKU is required.').max(60),
  description: z.string().max(2000).optional().or(z.literal('')),
  category_id: z.coerce.number().int().positive('Please select a category.'),
  unit_of_measure: z.string().trim().min(1).max(30).optional(),
  unit_price: z.coerce.number().min(0, 'Unit price cannot be negative.'),
  min_stock_level: z.coerce.number().int().min(0, 'Minimum stock level cannot be negative.').optional(),
  status: z.enum(['active', 'inactive', 'discontinued']).optional(),
  warehouse_id: z.coerce.number().int().positive().optional().nullable(),
  initial_quantity: z.coerce.number().int().min(0).optional(),
  bin_location: z.string().max(50).optional().or(z.literal('')),
});

const addInventorySchema = z.object({
  product_id: z.coerce.number().int().positive('Select a product.'),
  warehouse_id: z.coerce.number().int().positive('Select a warehouse.'),
  quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative.'),
  min_stock_level: z.coerce.number().int().min(0).optional().nullable(),
  bin_location: z.string().max(50).optional().or(z.literal('')),
});

const updateInventorySchema = z.object({
  quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative.').optional(),
  min_stock_level: z.coerce.number().int().min(0).optional().nullable(),
  bin_location: z.string().max(50).optional().or(z.literal('')),
  reason: z.string().max(255).optional().or(z.literal('')),
});

const stockMovementSchema = z.object({
  movement_type: z.enum(['IN', 'OUT', 'TRANSFER', 'ADJUSTMENT']),
  product_id: z.coerce.number().int().positive('Select a product.'),
  source_warehouse_id: z.coerce.number().int().positive().optional().nullable(),
  destination_warehouse_id: z.coerce.number().int().positive().optional().nullable(),
  quantity: z.coerce.number().int().optional(),
  new_quantity: z.coerce.number().int().min(0).optional().nullable(),
  unit_cost: z.coerce.number().min(0).optional().nullable(),
  reason: z.string().max(255).optional().or(z.literal('')),
  notes: z.string().max(1000).optional().or(z.literal('')),
  movement_date: z.string().optional().nullable(),
});

const supplierSchema = z.object({
  company_name: z.string().trim().min(2, 'Company name is required.').max(160),
  contact_person: z.string().max(120).optional().or(z.literal('')),
  email: z.string().email('Enter a valid email address.').optional().or(z.literal('')),
  phone: z.string().max(30).optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
  city: z.string().max(80).optional().or(z.literal('')),
  tax_id: z.string().max(60).optional().or(z.literal('')),
  lead_time_days: z.coerce.number().int().min(0).max(365).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  notes: z.string().max(1000).optional().or(z.literal('')),
});

const createPurchaseOrderSchema = z.object({
  supplier_id: z.coerce.number().int().positive('Select a supplier.'),
  warehouse_id: z.coerce.number().int().positive('Select a destination warehouse.'),
  order_date: z.string().optional(),
  expected_date: z.string().optional().or(z.literal('')),
  tax_rate: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().max(1000).optional().or(z.literal('')),
  status: z.enum(['draft', 'pending']).optional(),
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive('Select a product.'),
        quantity: z.coerce.number().int().positive('Quantity must be at least 1.'),
        unit_price: z.coerce.number().min(0, 'Unit price cannot be negative.').optional(),
      })
    )
    .min(1, 'Add at least one product line item.'),
});

const poActionSchema = z.object({
  action: z.enum(['submit', 'approve', 'cancel', 'receive']),
});

const createUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(100),
  role_id: z.coerce.number().int().positive('Select a role.'),
  phone: z.string().max(30).optional().or(z.literal('')),
  department: z.string().max(100).optional().or(z.literal('')),
  is_active: z.boolean().optional(),
});

const updateUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(100).optional().or(z.literal('')),
  role_id: z.coerce.number().int().positive('Select a role.'),
  phone: z.string().max(30).optional().or(z.literal('')),
  department: z.string().max(100).optional().or(z.literal('')),
  is_active: z.boolean(),
});

module.exports = {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  categorySchema,
  warehouseSchema,
  productSchema,
  addInventorySchema,
  updateInventorySchema,
  stockMovementSchema,
  supplierSchema,
  createPurchaseOrderSchema,
  poActionSchema,
  createUserSchema,
  updateUserSchema,
};
