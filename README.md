# InsightPro – Field Service Management System

A complete, interactive, frontend-only **Field Service Management System** built strictly with **HTML5, CSS3, Vanilla JavaScript, JSON sample data, and Browser LocalStorage** (zero frameworks, zero external chart/CSS libraries, and zero backend dependencies).

---

## Features & Modules

1. **Dashboard (`index.html` & `pages/dashboard.html`)**
   - Live KPIs: Total Work Orders, In Progress, Completed, Overdue (derived automatically from due date and status), Average Response Time, and Overall Technician Utilization.
   - Interactive native SVG charts: Work Order Trend (monthly created vs completed) & Service Performance donut chart.
   - Live operational widgets: Technician Status, Technician Utilization bars, Spare Parts Inventory alerts, and Recent Service Activity.

2. **Work Order Management (`pages/workorders.html`)**
   - Full CRUD with auto-generated unique IDs (`WO-2026-XXX`).
   - Technician assignment validation (prevents assigning `On Leave` or `Unavailable` technicians and requires a technician for `Assigned` / `In Progress` orders).
   - Automatic `Overdue` status derivation when `dueDate < today` and order is not `Completed` or `Cancelled`.
   - Search and filter by status, priority, and date, plus detailed inspection modal.

3. **Technician Management (`pages/technicians.html`)**
   - Add, edit, view profiles, and delete technicians (`TECH-XXX`).
   - Stores contact info (validated phone & email), specialization, Maharashtra territory, and availability (`Available`, `On Duty`, `On Leave`, `Unavailable`).
   - Tracks assigned open work orders and completed job history per technician.

4. **Parts & Tools Management (`pages/inventory.html`)**
   - Manage spare parts (`PART-XXX`), unique part numbers, quantities, minimum thresholds, and warehouses.
   - Low-stock & out-of-stock alert banner and badges.
   - Quick stock replenishment (`+ Stock`) and **Record Parts Used in Work Order** with automatic inventory deduction and persistent **Inventory Transaction History**.

---

## Project Structure

```text
InsightPro/
├── index.html
├── pages/
│   ├── dashboard.html
│   ├── workorders.html
│   ├── technicians.html
│   └── inventory.html
├── css/
│   ├── style.css
│   ├── dashboard.css
│   ├── components.css
│   └── responsive.css
├── js/
│   ├── storage.js
│   ├── main.js
│   ├── dashboard.js
│   ├── workorders.js
│   ├── technicians.js
│   └── inventory.js
├── data/
│   ├── workorders.json      (20 sample work orders)
│   ├── technicians.json     (10 sample technicians)
│   └── inventory.json       (15 sample spare parts)
└── README.md
```

---

## How to Run the Application

Because the application loads the initial sample JSON files (`data/*.json`) via the browser `fetch()` API on first launch, browsers block `fetch()` requests over the `file://` protocol due to CORS rules. Serve the `InsightPro` folder using any static local HTTP server:

### Option 1: Python Built-in HTTP Server
```bash
cd InsightPro
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

### Option 2: VS Code Live Server
1. Open the `InsightPro` folder in VS Code.
2. Right-click `index.html` and select **Open with Live Server**.

---

## Data Persistence & Backup

- On first load, `js/storage.js` fetches the 3 JSON files in `data/` and stores them in browser **LocalStorage** (`insightpro_*` keys).
- Subsequent reloads read directly from LocalStorage without overwriting your edits.
- Use **Export JSON** / **Import JSON** in the sidebar or top-right profile menu to back up or restore your workspace data at any time, or click **Reset Sample Data** to restore the initial dataset.

> **Note:** LocalStorage is browser-specific. This application is a frontend-only prototype and does not synchronize data across different browsers or devices.
