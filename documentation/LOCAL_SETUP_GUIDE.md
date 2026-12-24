# Local Setup Guide (Windows 10/11 + VS Code)

Follow these beginner-friendly steps to run the **Smart Warehouse Inventory and Stock Intelligence Management System** on your Windows laptop.

---

## Step 1: Install Prerequisites

1. **Node.js (LTS 18+):** Download and install from https://nodejs.org
2. **MySQL Server 8.0:** Download from https://dev.mysql.com/downloads/installer/ (remember the `root` password you choose during setup).
3. **Visual Studio Code:** https://code.visualstudio.com

Optional: **MySQL Workbench** to visually inspect tables and rows.

---

## Step 2: Verify Node.js, npm, and MySQL

Open **PowerShell** and run:

```powershell
node -v
npm -v
mysql --version
```

Check that the MySQL Windows service is running:

```powershell
Get-Service MySQL80
```

If status is `Stopped`, start it:

```powershell
Start-Service MySQL80
```

---

## Step 3: Open the Project in VS Code

1. Open Visual Studio Code.
2. Click **File → Open Folder...**
3. Select the exact folder:
   ```text
   C:\Users\User\.gemini\antigravity\scratch\Smart-Warehouse-Inventory-System
   ```

---

## Step 4: Configure Your MySQL Password

Open **`backend/.env`** in VS Code (this is the **only** file where you configure database credentials).

Replace `YOUR_MYSQL_PASSWORD` with your actual local MySQL password:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_ACTUAL_MYSQL_PASSWORD
DB_NAME=smart_warehouse

JWT_SECRET=smart_warehouse_dev_jwt_secret_change_this_to_a_long_random_value_2026
JWT_EXPIRES_IN=7d
```

Save the file (`Ctrl + S`).

---

## Step 5: Initialize the Database & Start the Backend (Terminal 1)

Open a terminal in VS Code (**Terminal → New Terminal**) and run:

```powershell
cd backend
npm install
npm run db:init
```

`npm run db:init` will safely:
- Connect to your local MySQL server
- Create the `smart_warehouse` database if it does not exist
- Create all 11 normalized tables, foreign keys, unique constraints, check constraints, and indexes
- Insert the 4 default roles (`admin`, `warehouse_manager`, `staff`, `viewer`)
- Create the default Administrator account with bcrypt password hashing
- Seed initial sample warehouses, categories, suppliers, products, inventory, purchase orders, stock movements, and alerts (only when tables are empty — safe to re-run anytime without deleting your data!)

Now start the backend server:

```powershell
npm run dev
```

You should see:
```text
Connected to MySQL database "smart_warehouse" at localhost:3306
Smart Warehouse API running at http://localhost:5000
Health check: http://localhost:5000/api/health
```

---

## Step 6: Start the Frontend (Terminal 2)

Open a **second** terminal in VS Code (click the `+` icon in the terminal pane) and run:

```powershell
cd frontend
npm install
npm run dev
```

Open your browser and visit:

**http://localhost:5173**

---

## Step 7: Sign In

Use the default administrator credentials:
- **Email:** `admin@smartwarehouse.local`
- **Password:** `Admin@12345`

You can also register a new account from the **Create account** link (assigned `staff` role automatically) or create users with any role under **Users & Roles** when logged in as admin.

---

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| `ECONNREFUSED` on port 3306 | Start the `MySQL80` service via `services.msc` or `Start-Service MySQL80`. |
| `ER_ACCESS_DENIED_ERROR` | Double-check `DB_USER` and `DB_PASSWORD` in `backend/.env`. |
| `ER_BAD_DB_ERROR` | Run `npm run db:init` inside the `backend` folder. |
| Frontend cannot reach backend | Confirm Terminal 1 is running at `http://localhost:5000` and `frontend/.env` has `VITE_API_URL=http://localhost:5000/api`. |
| `EADDRINUSE: 5000` | Another app is using port 5000. Change `PORT` in `backend/.env` and update `VITE_API_URL` in `frontend/.env`. |
