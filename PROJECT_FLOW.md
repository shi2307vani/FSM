# InsightPro FSM — Simple Project Flow Guide

A beginner-friendly guide to how the **InsightPro Field Service Management** app works.

---

## 1. 3 HTML Pages + 1 Shared JavaScript File (`js/app.js`)

All pages share **one single script**: `js/app.js`. When a page opens, `app.js` checks which page elements exist and runs only that page's section.

| Module | HTML Page | Section in `js/app.js` | Purpose |
| :--- | :--- | :--- | :--- |
| **Dashboard** | `index.html` / `pages/dashboard.html` | `initDashboardPage()` | KPIs, trend chart, status breakdown, technician stats, recent work orders |
| **Work Orders** | `pages/workorders.html` | `initWorkOrdersPage()` | Create, view, edit, filter, assign, and delete work orders |
| **Technicians** | `pages/technicians.html` | `initTechniciansPage()` | Add, edit, view profile, filter, and delete technicians |

---

## 2. How `js/app.js` Is Organized

`js/app.js` is split into 6 simple sections from top to bottom:
1. **Storage & Shared Helpers** — reads/writes `localStorage` and loads `data/workorders.json` + `data/technicians.json` on first launch.
2. **Shared Sidebar, Badge & Reset Button** — draws the open work order count badge, mobile menu toggle, and **Reset Sample Data** button.
3. **Dashboard** — renders KPIs, trend bars, status breakdown, technician status/utilization, and recent activity.
4. **Work Orders** — renders the table, search/filters, and Add/Edit/View modals.
5. **Technicians** — renders the technician cards, search/filters, and Add/Edit/Profile modals.
6. **App Startup** — runs `initData()`, sets up the sidebar, and auto-detects which page is open.

---

## 3. How `localStorage` Works

All 3 pages share the same 3 keys in browser `localStorage`:
- `insightpro_initialized`: `'true'` after the sample JSON files are loaded once.
- `insightpro_workorders`: array of work order objects.
- `insightpro_technicians`: array of technician objects.

Changes saved on one page (for example, adding a work order or deleting a technician) immediately appear on the other pages because they read from the same `localStorage` keys.
