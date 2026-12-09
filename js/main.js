// InsightPro - Shared Sidebar, Topbar, Search, Alerts & Toasts (main.js)

function getBasePath() {
  const path = window.location.pathname.replace(/\\/g, '/');
  return path.includes('/pages/') ? '../' : './';
}

const ICONS = {
  dashboard:
    '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  workorders:
    '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/></svg>',
  technicians:
    '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  inventory:
    '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>',
  search:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  bell:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  menu:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>',
  close:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>'
};

// Shows a temporary pop-up message in the bottom-right corner
function showToast(message, type) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast ' + (type || 'info');
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 3000);
}

// Styled confirmation dialog before deleting or resetting data
function confirmAction(title, message, onConfirm, confirmLabel) {
  let overlay = document.getElementById('global-confirm-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'global-confirm-modal';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-dialog modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 id="confirm-modal-title">Confirm Action</h3>
          <button type="button" class="modal-close" id="confirm-modal-x">${ICONS.close}</button>
        </div>
        <div class="modal-body">
          <p id="confirm-modal-msg" style="color: var(--text-secondary); font-size: 0.92rem;"></p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="confirm-modal-cancel">Cancel</button>
          <button type="button" class="btn btn-danger" id="confirm-modal-ok">Delete</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  document.getElementById('confirm-modal-title').textContent = title || 'Confirm Action';
  document.getElementById('confirm-modal-msg').textContent = message || 'Are you sure?';
  const okBtn = document.getElementById('confirm-modal-ok');
  okBtn.textContent = confirmLabel || 'Delete';

  function closeModal() {
    overlay.classList.remove('open');
  }

  document.getElementById('confirm-modal-cancel').onclick = closeModal;
  document.getElementById('confirm-modal-x').onclick = closeModal;
  overlay.onclick = function (e) {
    if (e.target === overlay) closeModal();
  };
  okBtn.onclick = function () {
    closeModal();
    if (typeof onConfirm === 'function') onConfirm();
  };

  overlay.classList.add('open');
}

// Builds alert notifications for overdue orders, unassigned orders, and low stock
function buildNotifications() {
  const workOrders = InsightStorage.getWorkOrders();
  const inventory = InsightStorage.getInventory();
  const list = [];

  for (const wo of workOrders) {
    const status = InsightUtils.getEffectiveWorkOrderStatus(wo);
    if (status === 'Overdue') {
      list.push({
        level: 'danger',
        title: 'Overdue: ' + wo.id,
        sub: wo.title + ' (Due ' + InsightUtils.formatDate(wo.dueDate) + ')',
        href: 'pages/workorders.html'
      });
    } else if (wo.status === 'New' && !wo.technicianId) {
      list.push({
        level: 'info',
        title: 'Unassigned Work Order: ' + wo.id,
        sub: wo.customer + ' • ' + wo.territory,
        href: 'pages/workorders.html'
      });
    }
  }

  for (const part of inventory) {
    if (part.quantity <= part.minStock) {
      list.push({
        level: 'warning',
        title: (part.quantity === 0 ? 'Out of Stock: ' : 'Low Stock: ') + part.name,
        sub: 'Remaining: ' + part.quantity + ' ' + part.unit + ' (Min: ' + part.minStock + ')',
        href: 'pages/inventory.html'
      });
    }
  }

  return list;
}

// Draws the shared left sidebar and top navigation bar
function renderShell(activePageKey, pageTitle, pageSubtitle) {
  const basePath = getBasePath();
  const workOrders = InsightStorage.getWorkOrders();
  const inventory = InsightStorage.getInventory();

  let openWoCount = 0;
  for (const wo of workOrders) {
    if (wo.status !== 'Completed' && wo.status !== 'Cancelled') {
      openWoCount++;
    }
  }

  let lowStockCount = 0;
  for (const part of inventory) {
    if (part.quantity <= part.minStock) {
      lowStockCount++;
    }
  }

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', href: basePath + 'pages/dashboard.html', icon: ICONS.dashboard, badge: 0 },
    { key: 'workorders', label: 'Work Orders', href: basePath + 'pages/workorders.html', icon: ICONS.workorders, badge: openWoCount },
    { key: 'technicians', label: 'Technicians', href: basePath + 'pages/technicians.html', icon: ICONS.technicians, badge: 0 },
    { key: 'inventory', label: 'Parts & Tools', href: basePath + 'pages/inventory.html', icon: ICONS.inventory, badge: lowStockCount, alert: lowStockCount > 0 }
  ];

  // Build sidebar HTML
  let navHtml = '';
  for (const item of navItems) {
    const activeClass = item.key === activePageKey ? 'active' : '';
    const badgeHtml = item.badge > 0
      ? '<span class="nav-badge ' + (item.alert ? 'alert' : '') + '">' + item.badge + '</span>'
      : '';

    navHtml += `
      <a href="${item.href}" class="nav-link ${activeClass}">
        ${item.icon}
        <span>${item.label}</span>
        ${badgeHtml}
      </a>
    `;
  }

  const sidebarEl = document.getElementById('app-sidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-brand">
        <a href="${basePath}index.html" class="brand-link">
          <div class="brand-logo">IP</div>
          <div class="brand-text">
            <h1>InsightPro</h1>
            <span>Field Service OS</span>
          </div>
        </a>
        <button type="button" class="sidebar-close-btn" id="sidebar-close-btn" aria-label="Close navigation">
          ${ICONS.close}
        </button>
      </div>

      <nav class="sidebar-nav" aria-label="Primary Navigation">
        <div class="nav-section-label">Operations</div>
        ${navHtml}
      </nav>

      <div class="sidebar-footer">
        <div class="sidebar-data-actions">
          <button type="button" class="sidebar-action-btn" id="sidebar-export-json">Export JSON</button>
          <button type="button" class="sidebar-action-btn" id="sidebar-import-json">Import JSON</button>
        </div>
        <button type="button" class="sidebar-reset-btn" id="sidebar-reset-data">Reset Sample Data</button>
        <input type="file" id="global-json-file-input" accept=".json,application/json" class="hidden" />
      </div>
    `;
  }

  // Build notification dropdown items
  const notifications = buildNotifications();
  let notifHtml = '<div class="empty-state" style="padding: 24px;"><p>All operations running smoothly.</p></div>';
  if (notifications.length > 0) {
    notifHtml = '';
    for (const n of notifications) {
      notifHtml += `
        <a href="${basePath}${n.href}" class="notif-item">
          <span class="notif-dot ${n.level}"></span>
          <div class="notif-content">
            <h5>${InsightUtils.escapeHtml(n.title)}</h5>
            <p>${InsightUtils.escapeHtml(n.sub)}</p>
          </div>
        </a>
      `;
    }
  }

  const topbarEl = document.getElementById('app-topbar');
  if (topbarEl) {
    topbarEl.innerHTML = `
      <div class="topbar-left">
        <button type="button" class="menu-toggle-btn" id="menu-toggle-btn" aria-label="Open navigation">
          ${ICONS.menu}
        </button>
        <div class="topbar-title-group">
          <h2>${InsightUtils.escapeHtml(pageTitle)}</h2>
          <p>${InsightUtils.escapeHtml(pageSubtitle || 'Maharashtra Field Service Operations')}</p>
        </div>
      </div>

      <div class="topbar-right">
        <div class="global-search-wrapper">
          <span class="global-search-icon">${ICONS.search}</span>
          <input type="search" id="global-search-input" class="global-search-input" placeholder="Search work orders, techs, parts..." autocomplete="off" />
          <div id="global-search-results" class="global-search-results"></div>
        </div>

        <div class="notification-wrapper">
          <button type="button" class="icon-btn" id="notification-bell-btn" aria-label="Notifications">
            ${ICONS.bell}
            ${notifications.length > 0 ? '<span class="notif-count-badge">' + notifications.length + '</span>' : ''}
          </button>
          <div class="dropdown-panel" id="notification-panel">
            <div class="dropdown-header">
              <span>Operational Alerts</span>
              <span class="badge badge-new badge-no-dot">${notifications.length}</span>
            </div>
            <div class="dropdown-body">${notifHtml}</div>
          </div>
        </div>

        <div class="profile-wrapper">
          <button type="button" class="profile-btn" id="profile-menu-btn">
            <div class="profile-avatar">AM</div>
            <div class="profile-info">
              <div class="profile-name">Arjun Mehta</div>
              <div class="profile-role">Operations Manager</div>
            </div>
          </button>
          <div class="dropdown-panel profile-menu" id="profile-menu-panel">
            <div class="dropdown-header"><span>Workspace Backup</span></div>
            <button type="button" class="profile-menu-item" id="profile-export-json">Export JSON Backup</button>
            <button type="button" class="profile-menu-item" id="profile-import-json">Import JSON Backup</button>
            <button type="button" class="profile-menu-item" id="profile-reset-data" style="color: var(--danger-600);">Reset to Sample Data</button>
          </div>
        </div>
      </div>
    `;
  }

  bindShellEvents(basePath);
}

function handleGlobalSearch(basePath) {
  const searchInput = document.getElementById('global-search-input');
  const searchResults = document.getElementById('global-search-results');
  const query = searchInput.value.trim().toLowerCase();

  if (query.length < 2) {
    searchResults.classList.remove('open');
    searchResults.innerHTML = '';
    return;
  }

  const matches = [];

  for (const wo of InsightStorage.getWorkOrders()) {
    if (
      wo.id.toLowerCase().includes(query) ||
      wo.title.toLowerCase().includes(query) ||
      wo.customer.toLowerCase().includes(query) ||
      wo.territory.toLowerCase().includes(query)
    ) {
      matches.push({
        title: wo.id + ' — ' + wo.title,
        sub: wo.customer + ' • ' + wo.territory,
        type: 'Work Order',
        href: basePath + 'pages/workorders.html?search=' + encodeURIComponent(wo.id)
      });
    }
  }

  for (const tech of InsightStorage.getTechnicians()) {
    if (
      tech.id.toLowerCase().includes(query) ||
      tech.name.toLowerCase().includes(query) ||
      tech.territory.toLowerCase().includes(query)
    ) {
      matches.push({
        title: tech.name + ' (' + tech.id + ')',
        sub: tech.specialization + ' • ' + tech.territory,
        type: 'Technician',
        href: basePath + 'pages/technicians.html?search=' + encodeURIComponent(tech.name)
      });
    }
  }

  for (const part of InsightStorage.getInventory()) {
    if (
      part.id.toLowerCase().includes(query) ||
      part.name.toLowerCase().includes(query) ||
      part.partNumber.toLowerCase().includes(query)
    ) {
      matches.push({
        title: part.name + ' (' + part.partNumber + ')',
        sub: 'Stock: ' + part.quantity + ' ' + part.unit,
        type: 'Spare Part',
        href: basePath + 'pages/inventory.html?search=' + encodeURIComponent(part.partNumber)
      });
    }
  }

  if (matches.length === 0) {
    searchResults.innerHTML = '<div class="search-result-item"><div class="search-result-title">No matching records found</div></div>';
  } else {
    let html = '';
    for (const m of matches.slice(0, 8)) {
      html += `
        <a href="${m.href}" class="search-result-item">
          <div class="search-result-main">
            <div class="search-result-title">${InsightUtils.escapeHtml(m.title)}</div>
            <div class="search-result-sub">${InsightUtils.escapeHtml(m.sub)}</div>
          </div>
          <span class="search-result-type">${m.type}</span>
        </a>
      `;
    }
    searchResults.innerHTML = html;
  }

  searchResults.classList.add('open');
}

function bindShellEvents(basePath) {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const toggleBtn = document.getElementById('menu-toggle-btn');
  const closeBtn = document.getElementById('sidebar-close-btn');

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
  }

  if (toggleBtn && sidebar) {
    toggleBtn.onclick = function () {
      sidebar.classList.add('open');
      if (backdrop) backdrop.classList.add('open');
    };
  }
  if (closeBtn) closeBtn.onclick = closeSidebar;
  if (backdrop) backdrop.onclick = closeSidebar;

  const notifBtn = document.getElementById('notification-bell-btn');
  const notifPanel = document.getElementById('notification-panel');
  const profileBtn = document.getElementById('profile-menu-btn');
  const profilePanel = document.getElementById('profile-menu-panel');

  if (notifBtn && notifPanel) {
    notifBtn.onclick = function (e) {
      e.stopPropagation();
      notifPanel.classList.toggle('open');
      if (profilePanel) profilePanel.classList.remove('open');
    };
  }

  if (profileBtn && profilePanel) {
    profileBtn.onclick = function (e) {
      e.stopPropagation();
      profilePanel.classList.toggle('open');
      if (notifPanel) notifPanel.classList.remove('open');
    };
  }

  const searchInput = document.getElementById('global-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      handleGlobalSearch(basePath);
    });
    searchInput.addEventListener('click', function (e) {
      e.stopPropagation();
    });
  }

  // Close open dropdowns when clicking outside
  document.onclick = function () {
    const nPanel = document.getElementById('notification-panel');
    const pPanel = document.getElementById('profile-menu-panel');
    const sResults = document.getElementById('global-search-results');
    if (nPanel) nPanel.classList.remove('open');
    if (pPanel) pPanel.classList.remove('open');
    if (sResults) sResults.classList.remove('open');
  };

  // Backup Export / Import / Reset buttons
  const fileInput = document.getElementById('global-json-file-input');

  function exportJson() {
    InsightStorage.exportAllDataAsJson();
    showToast('Backup JSON exported.', 'success');
  }

  function importJson() {
    if (fileInput) fileInput.click();
  }

  function resetData() {
    confirmAction(
      'Reset Sample Data',
      'Replace your current browser data with the original sample dataset?',
      async function () {
        const res = await InsightStorage.resetToSampleData(basePath);
        if (res.ok) {
          showToast('Sample dataset restored.', 'success');
          setTimeout(function () { window.location.reload(); }, 400);
        } else {
          showToast(res.error || 'Could not reload JSON files.', 'error');
        }
      },
      'Reset Data'
    );
  }

  document.getElementById('sidebar-export-json').onclick = exportJson;
  document.getElementById('profile-export-json').onclick = exportJson;
  document.getElementById('sidebar-import-json').onclick = importJson;
  document.getElementById('profile-import-json').onclick = importJson;
  document.getElementById('sidebar-reset-data').onclick = resetData;
  document.getElementById('profile-reset-data').onclick = resetData;

  if (fileInput) {
    fileInput.onchange = function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (evt) {
        const result = InsightStorage.importAllDataFromJson(evt.target.result);
        if (result.success) {
          showToast(result.message, 'success');
          setTimeout(function () { window.location.reload(); }, 600);
        } else {
          showToast(result.message, 'error');
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    };
  }
}

// Runs when any page finishes loading
async function bootstrapPage(options) {
  const basePath = getBasePath();
  const result = await InsightStorage.init(basePath);

  renderShell(options.pageKey, options.title, options.subtitle);

  if (!result.ok) {
    const main = document.querySelector('.page-content');
    if (main) {
      const banner = document.createElement('div');
      banner.className = 'system-banner';
      banner.innerHTML = '<div><strong>Could not load initial JSON files.</strong> Open this project using a local server (for example: <code>python -m http.server</code>).</div>';
      main.insertBefore(banner, main.firstChild);
    }
  }

  if (typeof options.onReady === 'function') {
    options.onReady();
  }
}

const InsightApp = {
  bootstrapPage: bootstrapPage,
  renderShell: renderShell,
  showToast: showToast,
  confirmAction: confirmAction
};
