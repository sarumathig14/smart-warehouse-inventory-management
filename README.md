# Smart Warehouse Inventory and Stock Intelligence Management System

A complete, commercial-grade full-stack warehouse management SaaS platform built with **React**, **Node.js / Express**, and **MySQL 8.0**.

> **Status:** Complete local full-stack application (ready to open directly in VS Code). AWS deployment is intentionally deferred until local execution is confirmed.

---

## Key Features

- **Premium SaaS Dashboard** — Deep Navy (`#14213D`), Royal Blue (`#2563EB`), and Cyan (`#06B6D4`) visual identity with live Recharts visualizations, KPI cards, low-stock alerts, warehouse utilization bars, and recent activity feeds powered strictly by MySQL APIs.
- **Authentication & Role-Based Access Control (RBAC)** — JWT authentication, bcrypt password hashing, registration, login with remember-me & password toggle, forgot-password request flow, and 4 roles: `admin`, `warehouse_manager`, `staff`, and `viewer`.
- **Inventory Management** — Search, category/warehouse/stock-status filters, column sorting, pagination, bin tracking, product detail modal, and CSV export.
- **Product & Category Management** — Unique SKU enforcement, pricing, reorder thresholds, opening warehouse stock assignment, and safe category deletion checks.
- **Warehouse Management** — Multi-depot overview, capacity utilization bars, valuation metrics, and per-warehouse stock inspection.
- **Transactional Stock Ledger** — ACID-safe Stock In, Stock Out, Inter-Warehouse Transfer (ordered row-level locking to avoid deadlocks), and Stock Adjustments preventing negative quantities.
- **Suppliers & Purchase Orders** — Vendor directory, multi-line PO creation with automatic tax/subtotal/total calculations, approval & cancellation workflows, and idempotent stock receipt preventing duplicate inventory additions.
- **Reports & Analytics** — Six dynamic MySQL reports (`Inventory`, `Low-Stock`, `Out-of-Stock`, `Stock Movements`, `Warehouse Summary`, `Purchase Orders`) with date/warehouse filters and one-click CSV export.
- **Notifications & Admin User Management** — Automatic low-stock, out-of-stock, and PO notifications in the top bar plus full administrator user/role management.

---

## Folder Structure

```text
Smart-Warehouse-Inventory-System/
├── frontend/                  # React + Vite + Axios + Recharts UI (port 5173)
│   ├── public/
│   ├── src/
│   │   ├── components/        # Reusable UI primitives, Sidebar, Topbar, ProtectedRoute
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── hooks/             # useDebounce
│   │   ├── layouts/           # AppLayout shell
│   │   ├── pages/             # All 13 application pages
│   │   ├── services/          # Axios client with JWT interceptors
│   │   ├── styles/            # Modular CSS design system (variables, base, layout, components, auth, pages)
│   │   └── utils/             # Currency/date formatters & CSV exporter
│   ├── .env
│   └── .env.example
├── backend/                   # Node.js + Express + mysql2 REST API (port 5000)
│   ├── src/
│   │   ├── config/            # Centralized env loader & MySQL pool
│   │   ├── controllers/       # Route handlers for all 12 modules
│   │   ├── database/          # Automatic init.js & idempotent seed.js
│   │   ├── middleware/        # JWT auth, RBAC authorize, Zod validation, errorHandler
│   │   ├── routes/            # RESTful route modules
│   │   ├── services/          # Transactional stock ledger & notification engine
│   │   └── utils/             # Zod schemas, response helpers, reference generator
│   ├── server.js
│   ├── .env                   # <-- Configure your MySQL password HERE
│   └── .env.example
├── database/
│   ├── schema.sql             # Normalized MySQL schema (11 tables, indexes, FKs, checks)
│   └── seed.sql               # Reference SQL seed file
├── documentation/
│   ├── LOCAL_SETUP_GUIDE.md   # Step-by-step Windows & VS Code guide
│   └── API_DOCUMENTATION.md   # Complete REST API endpoint reference
└── .gitignore
```

---

## Quick Start (Windows + VS Code)

1. **Configure MySQL credentials** in **`backend/.env`**:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=YOUR_ACTUAL_MYSQL_PASSWORD
   DB_NAME=smart_warehouse
   ```

2. **Initialize database & start backend** (VS Code Terminal 1):
   ```powershell
   cd backend
   npm install
   npm run db:init
   npm run dev
   ```
   Backend runs at: `http://localhost:5000` (health check: `http://localhost:5000/api/health`)

3. **Start frontend** (VS Code Terminal 2):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open in browser: **`http://localhost:5173`**

---

## Default Login Credentials (created by `npm run db:init`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@smartwarehouse.local` | `Admin@12345` |
| Warehouse Manager | `manager@smartwarehouse.local` | `Manager@12345` |
| Warehouse Staff | `staff@smartwarehouse.local` | `Staff@12345` |

> **Security Tip:** Change default passwords in **Settings** or **Users & Roles** and replace `JWT_SECRET` in `backend/.env` before deploying to any public server.

---

## Documentation

- [Local Windows Setup Guide](documentation/LOCAL_SETUP_GUIDE.md)
- [REST API Documentation](documentation/API_DOCUMENTATION.md)
