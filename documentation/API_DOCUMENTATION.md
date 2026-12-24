# REST API Documentation

**Base URL:** `http://localhost:5000/api`

All protected endpoints require the header:
```http
Authorization: Bearer <JWT_TOKEN>
```

Standard JSON response format:
```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "meta": { "total": 28, "page": 1, "limit": 12, "totalPages": 3 }
}
```

---

## Health

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| GET | `/health` | Public | Verifies API and MySQL pool connectivity |

## Authentication (`/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| POST | `/auth/login` | Public | Sign in and receive JWT token + user profile |
| POST | `/auth/register` | Public | Register a new `staff` user account |
| POST | `/auth/forgot-password` | Public | Request a password reset notice |
| GET | `/auth/me` | Required | Get current authenticated user profile |
| PUT | `/auth/profile` | Required | Update current user's name, phone, department |
| PUT | `/auth/change-password` | Required | Change password (verifies current password) |

## Dashboard (`/dashboard`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| GET | `/dashboard` | Required | Returns live KPI stats, category distribution, 30-day stock movement trends, recent movements, low-stock alerts, recent POs, and warehouse summary |

## Inventory (`/inventory`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/inventory` | All | Search, filter (`category_id`, `warehouse_id`, `stock_status`), sort, paginate |
| POST | `/inventory` | admin, manager, staff | Add product to warehouse (records opening movement if qty > 0) |
| PUT | `/inventory/:id` | admin, manager, staff | Update bin, min level, or quantity (creates adjustment movement) |
| DELETE | `/inventory/:id` | admin, manager | Delete zero-quantity inventory record |

## Products (`/products`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/products` | All | Search, filter, sort, paginate product catalog with summed stock |
| GET | `/products/:id` | All | Product details, stock by warehouse, and recent movements |
| POST | `/products` | admin, manager | Create product (enforces unique SKU; optional opening stock) |
| PUT | `/products/:id` | admin, manager | Update product metadata |
| DELETE | `/products/:id` | admin, manager | Delete product if unreferenced by movements or POs |

## Categories (`/categories`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/categories` | All | List categories with product count and stock totals |
| GET | `/categories/:id` | All | Category details and assigned products |
| POST | `/categories` | admin, manager | Create category |
| PUT | `/categories/:id` | admin, manager | Update category |
| DELETE | `/categories/:id` | admin, manager | Delete category (blocked if products are assigned) |

## Warehouses (`/warehouses`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/warehouses` | All | List warehouses with SKU count, units, value, utilization % |
| GET | `/warehouses/:id` | All | Warehouse details and stocked products |
| POST | `/warehouses` | admin, manager | Create warehouse |
| PUT | `/warehouses/:id` | admin, manager | Update warehouse |
| DELETE | `/warehouses/:id` | admin | Delete warehouse (blocked if holding stock) |

## Stock Movements (`/stock-movements`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/stock-movements` | All | Filterable, paginated audit ledger (`movement_type`, `warehouse_id`, `date_from`, `date_to`) |
| POST | `/stock-movements` | admin, manager, staff | Transactional `IN`, `OUT`, `TRANSFER`, or `ADJUSTMENT` (prevents negative stock) |

## Suppliers (`/suppliers`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/suppliers` | All | List suppliers with total PO count and spend |
| GET | `/suppliers/:id` | All | Supplier details and recent purchase orders |
| POST | `/suppliers` | admin, manager | Create supplier |
| PUT | `/suppliers/:id` | admin, manager | Update supplier |
| DELETE | `/suppliers/:id` | admin, manager | Delete supplier (blocked if linked to POs) |

## Purchase Orders (`/purchase-orders`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/purchase-orders` | All | List POs with filters and pagination |
| GET | `/purchase-orders/:id` | All | PO header + line items |
| POST | `/purchase-orders` | admin, manager | Create PO (`draft` or `pending`) with calculated subtotal/tax/total |
| PATCH | `/purchase-orders/:id/status` | role-checked | Action: `submit`, `approve`, `cancel`, or `receive` (transactional, prevents duplicate receipt) |

## Reports (`/reports`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| GET | `/reports?type=...` | All | `inventory`, `low_stock`, `out_of_stock`, `movements`, `warehouses`, `purchase_orders` |

## Users & Roles (`/users`)

| Method | Endpoint | Roles | Description |
| :--- | :--- | :--- | :--- |
| GET | `/users/roles` | admin | List available RBAC roles |
| GET | `/users` | admin | List users with search and role filters |
| POST | `/users` | admin | Create user with role assignment |
| PUT | `/users/:id` | admin | Update user, role, optional password, and active status |

## Notifications (`/notifications`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| GET | `/notifications` | All | Fetch latest 30 notifications and unread count |
| PATCH | `/notifications/:id/read` | All | Mark a single notification read |
| PATCH | `/notifications/read-all` | All | Mark all notifications read |
