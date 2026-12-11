// InsightPro - Unified Application Script (app.js)
// One JS file powering Dashboard, Work Orders, and Technicians.

const WO_KEY = 'insightpro_workorders';
const TECH_KEY = 'insightpro_technicians';

const REGIONS = {
  Pune: 'Western Maharashtra',
  Mumbai: 'Konkan',
  Nashik: 'North Maharashtra',
  'Chhatrapati Sambhajinagar': 'Marathwada',
  Kolhapur: 'Western Maharashtra',
  Nagpur: 'Vidarbha'
};

let editingId = null;

// ==========================================================
// 1. Storage & Shared Helpers
// ==========================================================

const basePath = () => (location.pathname.replace(/\\/g, '/').includes('/pages/') ? '../' : './');
const todayStr = () => new Date().toISOString().slice(0, 10);
const getList = (key) => JSON.parse(localStorage.getItem(key) || '[]');
const saveList = (key, list) => localStorage.setItem(key, JSON.stringify(list));
const badgeClass = (label) => 'badge-' + String(label || 'low').toLowerCase().replace(/\s+/g, '-');

function esc(val) {
  return String(val ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function getStatus(wo) {
  if (wo.status === 'Completed' || wo.status === 'Cancelled') return wo.status;
  return wo.dueDate && wo.dueDate < todayStr() ? 'Overdue' : wo.status;
}

function nextId(prefix, items) {
  const max = items.reduce((m, x) => Math.max(m, parseInt(String(x.id || '').split('-').pop(), 10) || 0), 0);
  return prefix + String(max + 1).padStart(3, '0');
}

async function initData() {
  if (localStorage.getItem('insightpro_initialized') === 'true') return;
  try {
    const [woRes, techRes] = await Promise.all([
      fetch(basePath() + 'data/workorders.json'),
      fetch(basePath() + 'data/technicians.json')
    ]);
    saveList(WO_KEY, await woRes.json());
    saveList(TECH_KEY, await techRes.json());
    localStorage.setItem('insightpro_initialized', 'true');
  } catch (err) {
    const content = document.querySelector('.page-content');
    if (content) {
      content.insertAdjacentHTML(
        'afterbegin',
        '<div class="system-banner"><div><strong>Could not load JSON files.</strong> Run a local server (e.g. <code>python -m http.server</code>).</div></div>'
      );
    }
    console.error(err);
  }
}

// ==========================================================
// 2. Shared Sidebar, Badge & Reset Button
// ==========================================================

function updateBadge() {
  const openCount = getList(WO_KEY).filter((w) => w.status !== 'Completed' && w.status !== 'Cancelled').length;
  const badge = document.getElementById('nav-open-wo-badge');
  if (!badge) return;
  badge.textContent = openCount || '';
  badge.style.display = openCount ? 'inline-block' : 'none';
}

function setupSidebar() {
  updateBadge();

  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const closeMenu = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  };

  document.getElementById('menu-toggle-btn').onclick = () => {
    sidebar.classList.add('open');
    backdrop.classList.add('open');
  };
  document.getElementById('sidebar-close-btn').onclick = closeMenu;
  backdrop.onclick = closeMenu;

  document.getElementById('sidebar-reset-data').onclick = async () => {
    if (!confirm('Reset browser data back to the original sample dataset?')) return;
    localStorage.clear();
    await initData();
    location.reload();
  };
}

// ==========================================================
// 3. Page 1: Dashboard
// ==========================================================

function initDashboardPage() {
  const workOrders = getList(WO_KEY);
  const technicians = getList(TECH_KEY);

  // KPI Cards
  const counts = { open: 0, inProgress: 0, completed: 0, overdue: 0 };
  workOrders.forEach((wo) => {
    const st = getStatus(wo);
    if (st === 'Completed') counts.completed++;
    else if (st === 'Overdue') counts.overdue++;
    if (st === 'In Progress') counts.inProgress++;
    if (st !== 'Completed' && st !== 'Cancelled') counts.open++;
  });

  const activeTechs = technicians.filter((t) => t.status === 'On Duty' || t.status === 'Available').length;
  const kpiCards = [
    ['Total Work Orders', workOrders.length, `${counts.open} currently open`],
    ['In Progress', counts.inProgress, `${counts.completed} completed`],
    ['Overdue Orders', counts.overdue, counts.overdue ? 'Needs attention' : 'All SLAs on track'],
    ['Active Technicians', `${activeTechs}/${technicians.length}`, 'Available or On Duty']
  ];

  document.getElementById('dashboard-kpi-grid').innerHTML = kpiCards.map(([label, val, meta]) => `
    <div class="kpi-card">
      <div><div class="kpi-label">${label}</div><div class="kpi-value" style="margin-top:8px;">${val}</div></div>
      <div class="kpi-meta">${meta}</div>
    </div>
  `).join('');

  // Monthly Work Order Trend
  const byMonth = {};
  workOrders.forEach((wo) => {
    const ym = String(wo.createdDate || '').slice(0, 7);
    if (!ym) return;
    byMonth[ym] = byMonth[ym] || { ym, total: 0, done: 0 };
    byMonth[ym].total++;
    if (wo.status === 'Completed') byMonth[ym].done++;
  });

  const months = Object.values(byMonth).sort((a, b) => a.ym.localeCompare(b.ym)).slice(-6);
  const maxMonthTotal = Math.max(1, ...months.map((m) => m.total));

  document.getElementById('wo-trend-chart').innerHTML = '<div class="list-stack">' + months.map((m) => `
    <div class="util-item">
      <div class="util-item-top">
        <span class="util-name">${m.ym}</span>
        <span class="util-meta">${m.done} completed / ${m.total} created</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.round((m.total / maxMonthTotal) * 100)}%"></div></div>
    </div>
  `).join('') + '</div>';

  // Service Performance Breakdown
  const total = workOrders.length || 1;
  const statuses = ['Completed', 'In Progress', 'Assigned', 'New', 'Overdue', 'On Hold'];

  document.getElementById('service-performance-chart').innerHTML = '<div class="list-stack">' + statuses.map((st) => {
    const count = workOrders.filter((w) => getStatus(w) === st).length;
    const pct = Math.round((count / total) * 100);
    return `
      <div class="util-item">
        <div class="util-item-top">
          <span class="badge ${badgeClass(st)}">${st}</span>
          <strong>${count} (${pct}%)</strong>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('') + '</div>';

  // Technician Status & Utilization
  document.getElementById('tech-status-widget').innerHTML = '<div class="list-stack">' + technicians.slice(0, 6).map((t) => `
    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.84rem;">
      <div><strong>${esc(t.name)}</strong><div class="text-muted" style="font-size:0.75rem;">${esc(t.territory)} • ${esc(t.specialization)}</div></div>
      <span class="badge ${badgeClass(t.status)}">${t.status}</span>
    </div>
  `).join('') + '</div>';

  document.getElementById('tech-utilization-widget').innerHTML = '<div class="list-stack">' + technicians.slice(0, 6).map((t) => {
    const open = workOrders.filter((w) => w.technicianId === t.id && w.status !== 'Completed' && w.status !== 'Cancelled').length;
    const pct = (t.status === 'On Leave' || t.status === 'Unavailable') ? 0 : Math.min(100, open * 35 + (t.status === 'On Duty' ? 40 : 15));
    return `
      <div class="util-item">
        <div class="util-item-top"><span class="util-name">${esc(t.name)}</span><strong>${pct}%</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('') + '</div>';

  // Recent Activity
  document.getElementById('recent-activity-widget').innerHTML = workOrders.slice(0, 5).map((wo) => {
    const st = getStatus(wo);
    return `
      <div class="activity-item" style="justify-content:space-between; align-items:center;">
        <div class="activity-body">
          <h5>${esc(wo.id)} — ${esc(wo.title)}</h5>
          <p>${esc(wo.customer)} • ${esc(wo.territory)} • Due ${wo.dueDate}</p>
        </div>
        <span class="badge ${badgeClass(st)}">${st}</span>
      </div>
    `;
  }).join('') || '<div class="empty-state"><p>No recent work orders.</p></div>';
}

// ==========================================================
// 4. Page 2: Work Orders
// ==========================================================

function renderWorkOrdersTable() {
  const orders = getList(WO_KEY);
  const techs = getList(TECH_KEY);

  const completed = orders.filter((w) => getStatus(w) === 'Completed').length;
  const overdue = orders.filter((w) => getStatus(w) === 'Overdue').length;
  const open = orders.filter((w) => w.status !== 'Completed' && w.status !== 'Cancelled').length;

  document.getElementById('wo-summary-kpis').innerHTML = [
    ['Total Work Orders', orders.length, ''],
    ['Active / Open', open, 'text-primary'],
    ['Overdue', overdue, 'text-danger'],
    ['Completed', completed, 'text-success']
  ].map(([lbl, val, cls]) => `<div class="kpi-card"><div class="kpi-label">${lbl}</div><div class="kpi-value ${cls}">${val}</div></div>`).join('');

  const q = document.getElementById('wo-search').value.trim().toLowerCase();
  const st = document.getElementById('wo-filter-status').value;
  const pr = document.getElementById('wo-filter-priority').value;
  const dt = document.getElementById('wo-filter-date').value;

  const filtered = orders.filter((wo) => {
    const tech = techs.find((t) => t.id === wo.technicianId);
    const text = `${wo.id} ${wo.title} ${wo.customer} ${wo.territory} ${tech ? tech.name : ''}`.toLowerCase();
    return (!q || text.includes(q)) && (!st || getStatus(wo) === st) && (!pr || wo.priority === pr) && (!dt || wo.dueDate === dt || wo.createdDate === dt);
  });

  document.getElementById('wo-table-count').textContent = `Showing ${filtered.length} of ${orders.length} work orders`;
  document.getElementById('wo-table-body').innerHTML = filtered.length ? filtered.map((wo) => {
    const status = getStatus(wo);
    const tech = techs.find((t) => t.id === wo.technicianId);
    return `
      <tr>
        <td><span class="id-pill">${esc(wo.id)}</span></td>
        <td><div style="font-weight:600;">${esc(wo.title)}</div><div class="text-muted" style="font-size:0.76rem;">${esc(wo.customer)}</div></td>
        <td>${esc(wo.serviceType)}</td>
        <td>${esc(wo.territory)}</td>
        <td>${tech ? esc(tech.name) : '<span class="text-muted">Unassigned</span>'}</td>
        <td><span class="badge ${badgeClass(wo.priority)}">${wo.priority}</span></td>
        <td style="font-size:0.78rem;"><div>Created: ${wo.createdDate}</div><div class="${status === 'Overdue' ? 'text-danger' : 'text-muted'}">Due: ${wo.dueDate}</div></td>
        <td><span class="badge ${badgeClass(status)}">${status}</span></td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-sm btn-secondary" onclick="viewWorkOrder('${wo.id}')">View</button>
            <button type="button" class="btn btn-sm btn-secondary" onclick="openWoModal('${wo.id}')">Edit</button>
            <button type="button" class="btn btn-sm btn-danger" onclick="deleteWorkOrder('${wo.id}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('') : '<tr><td colspan="9"><div class="empty-state"><h4>No work orders found</h4></div></td></tr>';

  updateBadge();
}

function openWoModal(id) {
  document.querySelectorAll('#wo-form .form-error').forEach((e) => (e.textContent = ''));
  const orders = getList(WO_KEY);
  const techOptions = ['<option value="">-- Unassigned --</option>'].concat(
    getList(TECH_KEY).map((t) => `<option value="${t.id}">${esc(t.name)} (${t.territory} • ${t.status})</option>`)
  );
  document.getElementById('wo-technician').innerHTML = techOptions.join('');

  if (id) {
    const wo = orders.find((w) => w.id === id);
    if (!wo) return;
    editingId = wo.id;
    document.getElementById('wo-modal-title').textContent = `Edit Work Order (${wo.id})`;
    document.getElementById('wo-id').value = wo.id;
    document.getElementById('wo-service-type').value = wo.serviceType;
    document.getElementById('wo-title').value = wo.title;
    document.getElementById('wo-customer').value = wo.customer;
    document.getElementById('wo-territory').value = wo.territory;
    document.getElementById('wo-contact-person').value = wo.contactPerson;
    document.getElementById('wo-contact-phone').value = wo.contactPhone;
    document.getElementById('wo-address').value = wo.locationAddress;
    document.getElementById('wo-priority').value = wo.priority;
    document.getElementById('wo-status').value = wo.status;
    document.getElementById('wo-technician').value = wo.technicianId || '';
    document.getElementById('wo-estimated-hours').value = wo.estimatedHours || 3;
    document.getElementById('wo-created-date').value = wo.createdDate;
    document.getElementById('wo-due-date').value = wo.dueDate;
    document.getElementById('wo-description').value = wo.description || '';
  } else {
    editingId = null;
    document.getElementById('wo-modal-title').textContent = 'Create Work Order';
    document.getElementById('wo-form').reset();
    document.getElementById('wo-id').value = nextId('WO-2026-', orders);
    document.getElementById('wo-created-date').value = todayStr();
    document.getElementById('wo-due-date').value = todayStr();
  }
  document.getElementById('wo-form-modal').classList.add('open');
}

function saveWorkOrder(e) {
  e.preventDefault();
  document.querySelectorAll('#wo-form .form-error').forEach((el) => (el.textContent = ''));

  const required = [
    ['wo-service-type', 'err-wo-service-type', 'Select a service type.'],
    ['wo-title', 'err-wo-title', 'Title is required.'],
    ['wo-customer', 'err-wo-customer', 'Customer is required.'],
    ['wo-territory', 'err-wo-territory', 'Select a territory.'],
    ['wo-contact-person', 'err-wo-contact-person', 'Contact person is required.'],
    ['wo-contact-phone', 'err-wo-contact-phone', 'Phone is required.'],
    ['wo-address', 'err-wo-address', 'Address is required.'],
    ['wo-due-date', 'err-wo-due-date', 'Due date is required.']
  ];

  let valid = true;
  required.forEach(([inputId, errId, msg]) => {
    if (!document.getElementById(inputId).value.trim()) {
      document.getElementById(errId).textContent = msg;
      valid = false;
    }
  });

  const data = {
    id: document.getElementById('wo-id').value.trim(),
    serviceType: document.getElementById('wo-service-type').value,
    title: document.getElementById('wo-title').value.trim(),
    customer: document.getElementById('wo-customer').value.trim(),
    territory: document.getElementById('wo-territory').value,
    contactPerson: document.getElementById('wo-contact-person').value.trim(),
    contactPhone: document.getElementById('wo-contact-phone').value.trim(),
    locationAddress: document.getElementById('wo-address').value.trim(),
    priority: document.getElementById('wo-priority').value,
    status: document.getElementById('wo-status').value,
    technicianId: document.getElementById('wo-technician').value,
    estimatedHours: Number(document.getElementById('wo-estimated-hours').value) || 3,
    createdDate: document.getElementById('wo-created-date').value,
    dueDate: document.getElementById('wo-due-date').value,
    description: document.getElementById('wo-description').value.trim()
  };

  if (data.dueDate < data.createdDate) {
    document.getElementById('err-wo-due-date').textContent = 'Due date cannot be before created date.';
    valid = false;
  }
  if ((data.status === 'Assigned' || data.status === 'In Progress') && !data.technicianId) {
    document.getElementById('err-wo-technician').textContent = 'Assign a technician for this status.';
    valid = false;
  }
  if (!valid) return;

  if (data.technicianId && data.status === 'New') data.status = 'Assigned';
  const orders = getList(WO_KEY);

  if (editingId) {
    const idx = orders.findIndex((w) => w.id === editingId);
    if (idx !== -1) orders[idx] = { ...orders[idx], ...data };
  } else {
    orders.unshift(data);
  }

  saveList(WO_KEY, orders);
  document.getElementById('wo-form-modal').classList.remove('open');
  renderWorkOrdersTable();
}

function viewWorkOrder(id) {
  const wo = getList(WO_KEY).find((w) => w.id === id);
  if (!wo) return;
  const tech = getList(TECH_KEY).find((t) => t.id === wo.technicianId);
  const status = getStatus(wo);

  document.getElementById('wo-view-title').textContent = `${wo.id} — Work Order Details`;
  document.getElementById('wo-view-body').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item full-width"><label>Title</label><p>${esc(wo.title)}</p></div>
      <div class="detail-item"><label>Status</label><p><span class="badge ${badgeClass(status)}">${status}</span></p></div>
      <div class="detail-item"><label>Priority</label><p><span class="badge ${badgeClass(wo.priority)}">${wo.priority}</span></p></div>
      <div class="detail-item"><label>Customer</label><p>${esc(wo.customer)}</p></div>
      <div class="detail-item"><label>Service Type</label><p>${esc(wo.serviceType)}</p></div>
      <div class="detail-item"><label>Contact</label><p>${esc(wo.contactPerson)} (${esc(wo.contactPhone)})</p></div>
      <div class="detail-item"><label>Technician</label><p>${tech ? esc(tech.name) : 'Unassigned'}</p></div>
      <div class="detail-item"><label>Territory</label><p>${esc(wo.territory)}</p></div>
      <div class="detail-item"><label>Created / Due</label><p>${wo.createdDate} → ${wo.dueDate}</p></div>
      <div class="detail-item full-width"><label>Address</label><p>${esc(wo.locationAddress)}</p></div>
      <div class="detail-item full-width"><label>Description</label><p>${esc(wo.description || 'No description.')}</p></div>
    </div>`;
  document.getElementById('wo-view-modal').classList.add('open');
}

function deleteWorkOrder(id) {
  if (!confirm(`Delete work order ${id}?`)) return;
  saveList(WO_KEY, getList(WO_KEY).filter((w) => w.id !== id));
  renderWorkOrdersTable();
}

function initWorkOrdersPage() {
  document.getElementById('btn-new-workorder').onclick = () => openWoModal(null);
  document.getElementById('wo-modal-close').onclick = () => document.getElementById('wo-form-modal').classList.remove('open');
  document.getElementById('wo-form-cancel').onclick = () => document.getElementById('wo-form-modal').classList.remove('open');
  document.getElementById('wo-form').onsubmit = saveWorkOrder;
  document.getElementById('wo-view-close').onclick = () => document.getElementById('wo-view-modal').classList.remove('open');
  document.getElementById('wo-view-close-btn').onclick = () => document.getElementById('wo-view-modal').classList.remove('open');

  ['wo-search', 'wo-filter-status', 'wo-filter-priority', 'wo-filter-date'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderWorkOrdersTable);
    document.getElementById(id).addEventListener('change', renderWorkOrdersTable);
  });

  document.getElementById('wo-clear-filters').onclick = () => {
    ['wo-search', 'wo-filter-status', 'wo-filter-priority', 'wo-filter-date'].forEach((id) => (document.getElementById(id).value = ''));
    renderWorkOrdersTable();
  };

  if (new URLSearchParams(location.search).get('action') === 'new') openWoModal(null);
  renderWorkOrdersTable();
}

// ==========================================================
// 5. Page 3: Technicians
// ==========================================================

function renderTechniciansGrid() {
  const techs = getList(TECH_KEY);
  const orders = getList(WO_KEY);

  const available = techs.filter((t) => t.status === 'Available').length;
  const onDuty = techs.filter((t) => t.status === 'On Duty').length;
  document.getElementById('tech-summary-kpis').innerHTML = [
    ['Total Technicians', techs.length, ''],
    ['Available Now', available, 'text-success'],
    ['On Duty', onDuty, 'text-primary'],
    ['On Leave / Unavailable', techs.length - available - onDuty, 'text-warning']
  ].map(([lbl, val, cls]) => `<div class="kpi-card"><div class="kpi-label">${lbl}</div><div class="kpi-value ${cls}">${val}</div></div>`).join('');

  const q = document.getElementById('tech-search').value.trim().toLowerCase();
  const st = document.getElementById('tech-filter-status').value;
  const ter = document.getElementById('tech-filter-territory').value;
  const filtered = techs.filter((t) => {
    const text = `${t.id} ${t.name} ${t.specialization} ${t.email} ${t.territory}`.toLowerCase();
    return (!q || text.includes(q)) && (!st || t.status === st) && (!ter || t.territory === ter);
  });

  document.getElementById('tech-cards-grid').innerHTML = filtered.length ? filtered.map((tech) => {
    const initials = tech.name.split(' ').slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
    const assigned = orders.filter((w) => w.technicianId === tech.id && w.status !== 'Completed' && w.status !== 'Cancelled').length;
    const completed = orders.filter((w) => w.technicianId === tech.id && w.status === 'Completed').length;

    return `
      <article class="tech-card">
        <div class="tech-card-header">
          <div class="tech-avatar">${esc(initials)}</div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong>${esc(tech.name)}</strong>
              <span class="badge ${badgeClass(tech.status)}">${tech.status}</span>
            </div>
            <div class="text-muted" style="font-size:0.78rem;">${tech.id} • ${esc(tech.specialization)}</div>
          </div>
        </div>
        <div style="font-size:0.82rem; color:var(--text-secondary);">
          <div><strong>Territory:</strong> ${esc(tech.territory)} (${esc(tech.region)})</div>
          <div><strong>Phone:</strong> ${esc(tech.phone)}</div>
          <div><strong>Email:</strong> ${esc(tech.email)}</div>
        </div>
        <div class="tech-metrics-row">
          <div><div class="tech-metric-val">${assigned}</div><div class="tech-metric-lbl">Assigned</div></div>
          <div><div class="tech-metric-val text-success">${completed}</div><div class="tech-metric-lbl">Completed</div></div>
          <div><div class="tech-metric-val">${tech.rating || '4.5'}★</div><div class="tech-metric-lbl">Rating</div></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:6px; border-top:1px solid var(--bg-subtle);">
          <button type="button" class="btn btn-sm btn-secondary" onclick="viewTechProfile('${tech.id}')">Profile</button>
          <div class="row-actions">
            <button type="button" class="btn btn-sm btn-secondary" onclick="openTechModal('${tech.id}')">Edit</button>
            <button type="button" class="btn btn-sm btn-danger" onclick="deleteTechnician('${tech.id}')">Delete</button>
          </div>
        </div>
      </article>`;
  }).join('') : '<div class="card" style="grid-column:1 / -1;"><div class="empty-state"><h4>No technicians found</h4></div></div>';
}

function openTechModal(id) {
  document.querySelectorAll('#tech-form .form-error').forEach((e) => (e.textContent = ''));
  const techs = getList(TECH_KEY);

  if (id) {
    const tech = techs.find((t) => t.id === id);
    if (!tech) return;
    editingId = tech.id;
    document.getElementById('tech-modal-title').textContent = `Edit Technician (${tech.id})`;
    document.getElementById('tech-id').value = tech.id;
    document.getElementById('tech-status').value = tech.status;
    document.getElementById('tech-name').value = tech.name;
    document.getElementById('tech-phone').value = tech.phone;
    document.getElementById('tech-email').value = tech.email;
    document.getElementById('tech-specialization').value = tech.specialization;
    document.getElementById('tech-territory').value = tech.territory;
    document.getElementById('tech-experience').value = tech.experienceYears || 3;
    document.getElementById('tech-rating').value = tech.rating || 4.5;
  } else {
    editingId = null;
    document.getElementById('tech-modal-title').textContent = 'Add Technician';
    document.getElementById('tech-form').reset();
    document.getElementById('tech-id').value = nextId('TECH-', techs);
  }
  document.getElementById('tech-form-modal').classList.add('open');
}

function saveTechnician(e) {
  e.preventDefault();
  document.querySelectorAll('#tech-form .form-error').forEach((el) => (el.textContent = ''));

  const required = [
    ['tech-name', 'err-tech-name', 'Name is required.'],
    ['tech-phone', 'err-tech-phone', 'Phone is required.'],
    ['tech-email', 'err-tech-email', 'Email is required.'],
    ['tech-specialization', 'err-tech-specialization', 'Specialization is required.'],
    ['tech-territory', 'err-tech-territory', 'Select a territory.']
  ];

  let valid = true;
  required.forEach(([inputId, errId, msg]) => {
    if (!document.getElementById(inputId).value.trim()) {
      document.getElementById(errId).textContent = msg;
      valid = false;
    }
  });
  if (!valid) return;

  const territory = document.getElementById('tech-territory').value;
  const data = {
    id: document.getElementById('tech-id').value.trim(),
    status: document.getElementById('tech-status').value,
    name: document.getElementById('tech-name').value.trim(),
    phone: document.getElementById('tech-phone').value.trim(),
    email: document.getElementById('tech-email').value.trim(),
    specialization: document.getElementById('tech-specialization').value.trim(),
    territory: territory,
    region: REGIONS[territory] || 'Maharashtra',
    experienceYears: Number(document.getElementById('tech-experience').value) || 0,
    rating: Math.min(5, Math.max(1, Number(document.getElementById('tech-rating').value) || 4.5))
  };

  const techs = getList(TECH_KEY);
  if (editingId) {
    const idx = techs.findIndex((t) => t.id === editingId);
    if (idx !== -1) techs[idx] = { ...techs[idx], ...data };
  } else {
    techs.push(data);
  }

  saveList(TECH_KEY, techs);
  document.getElementById('tech-form-modal').classList.remove('open');
  renderTechniciansGrid();
}

function viewTechProfile(id) {
  const tech = getList(TECH_KEY).find((t) => t.id === id);
  if (!tech) return;
  const orders = getList(WO_KEY).filter((w) => w.technicianId === tech.id);
  const open = orders.filter((w) => w.status !== 'Completed' && w.status !== 'Cancelled');
  const done = orders.filter((w) => w.status === 'Completed');

  const makeItems = (list, bg) => list.length
    ? list.map((w) => `<li style="padding:8px 10px; background:${bg}; border-radius:8px; font-size:0.83rem;"><strong>${w.id}</strong> — ${esc(w.title)} (${w.status})</li>`).join('')
    : '<p class="text-muted" style="font-size:0.84rem;">None</p>';

  document.getElementById('tech-profile-title').textContent = `${tech.name} (${tech.id})`;
  document.getElementById('tech-profile-body').innerHTML = `
    <div class="detail-grid" style="margin-bottom:16px;">
      <div class="detail-item"><label>Status</label><p><span class="badge ${badgeClass(tech.status)}">${tech.status}</span></p></div>
      <div class="detail-item"><label>Territory</label><p>${esc(tech.territory)} (${esc(tech.region)})</p></div>
      <div class="detail-item"><label>Specialization</label><p>${esc(tech.specialization)}</p></div>
      <div class="detail-item"><label>Experience / Rating</label><p>${tech.experienceYears || 0} yrs • ${tech.rating || 4.5} ★</p></div>
      <div class="detail-item"><label>Phone</label><p>${esc(tech.phone)}</p></div>
      <div class="detail-item"><label>Email</label><p>${esc(tech.email)}</p></div>
    </div>
    <h4 style="font-size:0.9rem; margin-bottom:8px;">Open Work Orders (${open.length})</h4>
    <ul style="display:flex; flex-direction:column; gap:6px; margin-bottom:14px;">${makeItems(open, 'var(--bg-subtle)')}</ul>
    <h4 style="font-size:0.9rem; margin-bottom:8px;">Completed Work Orders (${done.length})</h4>
    <ul style="display:flex; flex-direction:column; gap:6px;">${makeItems(done, 'var(--success-50)')}</ul>`;
  document.getElementById('tech-profile-modal').classList.add('open');
}

function deleteTechnician(id) {
  if (!confirm(`Remove technician ${id}? Open assigned work orders will become unassigned.`)) return;
  saveList(TECH_KEY, getList(TECH_KEY).filter((t) => t.id !== id));
  const orders = getList(WO_KEY).map((wo) =>
    wo.technicianId === id && wo.status !== 'Completed' && wo.status !== 'Cancelled'
      ? { ...wo, technicianId: '', status: wo.status === 'Assigned' ? 'New' : wo.status }
      : wo
  );
  saveList(WO_KEY, orders);
  renderTechniciansGrid();
  updateBadge();
}

function initTechniciansPage() {
  document.getElementById('btn-new-tech').onclick = () => openTechModal(null);
  document.getElementById('tech-modal-close').onclick = () => document.getElementById('tech-form-modal').classList.remove('open');
  document.getElementById('tech-form-cancel').onclick = () => document.getElementById('tech-form-modal').classList.remove('open');
  document.getElementById('tech-form').onsubmit = saveTechnician;
  document.getElementById('tech-profile-close').onclick = () => document.getElementById('tech-profile-modal').classList.remove('open');
  document.getElementById('tech-profile-close-btn').onclick = () => document.getElementById('tech-profile-modal').classList.remove('open');

  ['tech-search', 'tech-filter-status', 'tech-filter-territory'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderTechniciansGrid);
    document.getElementById(id).addEventListener('change', renderTechniciansGrid);
  });

  document.getElementById('tech-clear-filters').onclick = () => {
    ['tech-search', 'tech-filter-status', 'tech-filter-territory'].forEach((id) => (document.getElementById(id).value = ''));
    renderTechniciansGrid();
  };

  renderTechniciansGrid();
}

// ==========================================================
// 6. App Startup (Auto-detects which page is open)
// ==========================================================

document.addEventListener('DOMContentLoaded', async () => {
  await initData();
  setupSidebar();

  if (document.getElementById('dashboard-kpi-grid')) initDashboardPage();
  if (document.getElementById('wo-table-body')) initWorkOrdersPage();
  if (document.getElementById('tech-cards-grid')) initTechniciansPage();
});

