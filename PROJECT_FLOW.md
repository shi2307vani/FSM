# InsightPro FSM — Full Project Flow Guide

A single, beginner-friendly guide to how the entire **InsightPro Field Service Management** application works from start to finish.

---

## 1. Project Overview (4 Core Modules)

InsightPro is a **frontend-only web app** built with **HTML + CSS + Vanilla JavaScript + JSON + `localStorage`** (no backend server or database).

1. **Dashboard** (`index.html` / `pages/dashboard.html` + `js/dashboard.js`)  
   Shows live KPIs, charts, technician utilization, low-stock parts, and recent activity.
2. **Work Orders** (`pages/workorders.html` + `js/workorders.js`)  
   Create, view, edit, filter, assign, and delete service jobs (`WO-2026-XXX`).
3. **Technicians** (`pages/technicians.html` + `js/technicians.js`)  
   Manage field engineers (`TECH-XXX`), availability, territory, and job history.
4. **Parts & Tools Inventory** (`pages/inventory.html` + `js/inventory.js`)  
   Manage spare parts (`PART-XXX`), restock items, record parts used in work orders, and view transaction history.

---

## 2. File Load Order on Every Page

Every HTML page loads JavaScript in the exact same 3-step order at the bottom of `<body>`:

```text
1. js/storage.js   --> Data layer (localStorage CRUD + helper utilities)
2. js/main.js      --> Shared UI shell (sidebar, topbar, search, alerts, modals, toasts)
3. js/<page>.js    --> Specific page logic (dashboard.js / workorders.js / technicians.js / inventory.js)
```

Why this order matters:
- `<page>.js` calls functions from `InsightApp` (`main.js`) and `InsightStorage` / `InsightUtils` (`storage.js`).
- `main.js` calls functions from `InsightStorage` / `InsightUtils` (`storage.js`).

---

## 3. Startup Flow (What Happens When You Open Any Page)

```text
Browser opens HTML page
        │
        ▼
DOMContentLoaded fires in js/<page>.js
        │
        ▼
InsightApp.bootstrapPage({ pageKey, title, subtitle, onReady })   [main.js]
        │
        ├──► 1. getBasePath() checks if URL contains "/pages/" ("../" vs "./")
        │
        ├──► 2. await InsightStorage.init(basePath)                 [storage.js]
        │        ├── Is localStorage "insightpro_initialized" === "true"?
        │        │     ├── YES ──► Skip fetch, read directly from localStorage
        │        │     └── NO  ──► fetch() 3 JSON seed files:
        │        │                    • data/workorders.json
        │        │                    • data/technicians.json
        │        │                    • data/inventory.json
        │        │                 + buildInitialHistory()
        │        │                 + save all arrays into localStorage
        │        │
        ├──► 3. renderShell(pageKey, title, subtitle)               [main.js]
        │        ├── Draws sidebar (#app-sidebar) with open WO & low-stock badges
        │        ├── Draws topbar (#app-topbar) with search, alerts bell & backup menu
        │        └── bindShellEvents() wires clicks, search input & JSON import/export
        │
        └──► 4. Calls options.onReady()                             [js/<page>.js]
                 └── Binds page buttons/filters and renders the page content
```

> **Why a local HTTP server is required:** On first launch, `fetchJsonFile()` reads `data/*.json`. Browsers block `fetch()` over `file://` for security, so you run `python -m http.server 8080` and open `http://localhost:8080`.

---

## 4. How Data Is Stored (`js/storage.js`)

All data lives in browser `localStorage` under 6 keys (`STORAGE_KEYS`):

| `localStorage` Key | Contents | Read / Write Functions |
| :--- | :--- | :--- |
| `insightpro_initialized` | `'true'` once seeded | Checked in `initStorage()` |
| `insightpro_workorders` | Array of work order objects | `getWorkOrders()`, `addWorkOrder()`, `updateWorkOrder()`, `deleteWorkOrder()` |
| `insightpro_technicians` | Array of technician objects | `getTechnicians()`, `addTechnician()`, `updateTechnician()`, `deleteTechnician()` |
| `insightpro_inventory` | Array of spare part objects | `getInventory()`, `addPart()`, `updatePart()`, `deletePart()`, `restockPart()`, `consumePartsForWorkOrder()` |
| `insightpro_inventory_transactions` | Restocked / Consumed history | `getTransactions()`, updated by `addPart()`, `restockPart()`, `consumePartsForWorkOrder()` |
| `insightpro_recent_activities` | Latest 30 activity feed entries | `getActivities()`, `logActivity()` |

Key helper rules in `storage.js`:
- `getEffectiveWorkOrderStatus(wo)`: If a work order is not `Completed` or `Cancelled` and `dueDate < today`, it automatically returns `'Overdue'`.
- `generateUniqueId(prefix, existingItems, padLength)`: Splits existing IDs on `-`, finds the highest number, adds `1`, and pads with zeros (e.g. `WO-2026-021`, `TECH-111`, `PART-016`).
- `exportAllDataAsJson()` / `importAllDataFromJson()` / `resetToSampleData()`: Let you download, restore, or reset all `localStorage` data.

---

## 5. Page-by-Page Flow

### A. Shared Shell (`js/main.js`)
- `renderShell()` builds the left sidebar and top header on every page.
- `buildNotifications()` scans `localStorage` for **Overdue** work orders, **Unassigned New** work orders, and **Low / Out of Stock** parts to populate the bell dropdown.
- `handleGlobalSearch()` searches work orders, technicians, and parts as you type and links straight to the matching page (`?search=...`).
- `showToast()` displays bottom-right success/error messages; `confirmAction()` opens the styled `#global-confirm-modal` dialog before deletes or resets.

### B. Dashboard (`index.html` / `pages/dashboard.html` + `js/dashboard.js`)
1. `computeDashboardMetrics()` loops through work orders, technicians, and inventory to count totals, averages, and technician utilization percentages.
2. `renderDashboard()` updates all dashboard cards:
   - `renderKpis()` → 6 KPI summary cards.
   - `renderWorkOrderTrendChart()` → SVG grouped bar chart (monthly Created vs Completed).
   - `renderServicePerformanceChart()` → SVG donut chart by status.
   - `attachChartTooltips()` → Shows `.chart-tooltip` when hovering over bars or donut slices.
   - `renderTechnicianStatus()` & `renderTechnicianUtilization()` → Workforce breakdown and capacity bars.
   - `renderInventoryWidget()` → Total SKUs/units and low-stock items.
   - `renderRecentActivity()` → Latest actions logged by `logActivity()`.

### C. Work Orders (`pages/workorders.html` + `js/workorders.js`)
1. `renderWorkOrderTable()` calls `getFilteredWorkOrders()` (search + status + priority + date), updates the 4 KPI cards via `renderWorkOrderKpis()`, and fills `#wo-table-body`.
2. Clicking **+ Create Work Order** or an **Edit** icon calls `openWorkOrderModal(id)`, which fills `#wo-technician` using `populateTechnicianDropdown()`.
3. Submitting the form runs `saveWorkOrder()`:
   - Validates required fields and dates (`dueDate >= createdDate`).
   - Requires a technician if status is `Assigned` or `In Progress`.
   - Blocks assigning technicians whose status is `On Leave` or `Unavailable`.
   - Automatically changes `New` → `Assigned` if a technician is selected.
   - Saves via `InsightStorage.addWorkOrder()` or `updateWorkOrder()`, refreshes the shell badge counts (`renderShell`) and table (`renderWorkOrderTable`).
4. Clicking **View** calls `viewWorkOrder(id)` to show `#wo-view-modal`; clicking **Delete** calls `deleteWorkOrderRow(id)` with confirmation.

### D. Technicians (`pages/technicians.html` + `js/technicians.js`)
1. `renderTechniciansGrid()` calls `getFilteredTechnicians()`, updates availability KPIs (`renderTechnicianKpis()`), counts each technician's open & completed work orders, and renders cards into `#tech-cards-grid`.
2. Clicking **+ Add Technician** or **Edit** opens `#tech-form-modal` via `openTechModal(id)`.
3. `saveTechnician()` validates phone, unique email, specialization, and territory, looks up the Maharashtra region via `getRegionForTerritory()`, and saves through `InsightStorage`.
4. Clicking **View Profile** calls `viewTechProfile(id)` to list that technician's open and completed work orders.
5. Clicking **Delete** calls `deleteTechCard(id)` → `InsightStorage.deleteTechnician(id)`, which also unassigns that technician from any open work orders so no broken IDs remain.

### E. Parts & Tools Inventory (`pages/inventory.html` + `js/inventory.js`)
1. `renderInventoryPage()` calls `renderInventorySummary()` (KPIs + low-stock warning banner), fills the Spare Parts table (`#inv-table-body`), and calls `renderTransactionsTable()` (`#inv-txn-body`).
2. **Add / Edit Part**: `openPartModal(id)` → `savePart()` checks unique Part Number and saves via `addPart()` / `updatePart()`. Adding a part with `quantity > 0` also records a `Restocked` transaction.
3. **+ Stock (Restock)**: `openRestockModal(id)` → `saveRestock()` → `InsightStorage.restockPart()` increases quantity and logs a `Restocked` transaction.
4. **Record Parts Used**: `openConsumeModal()` → `saveConsumeParts()` → `InsightStorage.consumePartsForWorkOrder()` verifies enough stock exists, subtracts the used quantity, and logs a `Consumed` transaction linked to the chosen work order.

---

## 6. How Modules Stay Synced Automatically

Because every page reads from the **same `localStorage` keys** (`InsightStorage`):
- Creating or completing a **Work Order** immediately updates the Dashboard KPIs, Charts, Sidebar open-count badge, Notification bell, and the assigned Technician's job count.
- Deleting a **Technician** automatically unassigns them from open Work Orders.
- Restocking or consuming a **Spare Part** updates the Inventory Valuation, Low-Stock banner, Sidebar alert badge, Notification bell, Dashboard Spare Parts widget, and Transaction History table.

---

## 7. Quick 30-Second Summary (For Explaining the Project)

> *"InsightPro is a 4-module Field Service Management web app built with plain HTML, CSS, and Vanilla JavaScript. On first load, `storage.js` fetches sample JSON files once and saves them in browser `localStorage`. `main.js` builds the shared sidebar, topbar, search, and notifications on every page. Each page script—`dashboard.js`, `workorders.js`, `technicians.js`, and `inventory.js`—reads from `InsightStorage`, validates user forms, updates `localStorage`, and re-renders the UI so changes in one module immediately reflect across the entire app."*

