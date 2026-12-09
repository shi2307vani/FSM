// InsightPro - Dashboard Page (dashboard.js)
// Reads work orders, technicians, and inventory from localStorage and displays KPIs and charts.

function computeDashboardMetrics() {
  const workOrders = InsightStorage.getWorkOrders();
  const technicians = InsightStorage.getTechnicians();
  const inventory = InsightStorage.getInventory();

  let inProgress = 0;
  let completed = 0;
  let overdue = 0;
  let responseSum = 0;
  let responseCount = 0;

  for (const wo of workOrders) {
    const status = InsightUtils.getEffectiveWorkOrderStatus(wo);
    if (status === 'In Progress') inProgress++;
    if (status === 'Completed') completed++;
    if (status === 'Overdue') overdue++;

    const resp = Number(wo.responseTimeHours);
    if (resp > 0) {
      responseSum += resp;
      responseCount++;
    }
  }

  const avgResponseHours = responseCount > 0 ? (responseSum / responseCount).toFixed(1) : '0.0';

  let activeTechCount = 0;
  let totalUtil = 0;
  const techUtilList = [];

  for (const tech of technicians) {
    if (tech.status === 'On Duty' || tech.status === 'Available') {
      activeTechCount++;
    }

    let openJobs = 0;
    let doneJobs = 0;
    for (const wo of workOrders) {
      if (wo.technicianId === tech.id) {
        if (wo.status === 'Completed') doneJobs++;
        else if (wo.status !== 'Cancelled') openJobs++;
      }
    }

    let utilPct = 0;
    if (tech.status !== 'On Leave' && tech.status !== 'Unavailable') {
      utilPct = Math.min(100, openJobs * 35 + doneJobs * 15);
      if (tech.status === 'On Duty' && utilPct < 45) utilPct = 45;
    }

    totalUtil += utilPct;
    techUtilList.push({ tech: tech, utilPct: utilPct });
  }

  const overallUtilization = technicians.length > 0 ? Math.round(totalUtil / technicians.length) : 0;
  const completionRate = workOrders.length > 0 ? Math.round((completed / workOrders.length) * 100) : 0;

  return {
    workOrders: workOrders,
    technicians: technicians,
    inventory: inventory,
    totalWorkOrders: workOrders.length,
    inProgressCount: inProgress,
    completedCount: completed,
    overdueCount: overdue,
    avgResponseHours: avgResponseHours,
    overallUtilization: overallUtilization,
    activeTechCount: activeTechCount,
    completionRate: completionRate,
    techUtilList: techUtilList
  };
}

function renderKpis(metrics) {
  const container = document.getElementById('dashboard-kpi-grid');
  if (!container) return;

  const kpis = [
    {
      label: 'Total Work Orders',
      value: metrics.totalWorkOrders,
      meta: metrics.completionRate + '% overall completion',
      color: 'blue',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg>'
    },
    {
      label: 'In Progress',
      value: metrics.inProgressCount,
      meta: 'Active field dispatches',
      color: 'indigo',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>'
    },
    {
      label: 'Completed Orders',
      value: metrics.completedCount,
      meta: 'Signed off & verified',
      color: 'green',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>'
    },
    {
      label: 'Overdue Orders',
      value: metrics.overdueCount,
      meta: metrics.overdueCount > 0 ? 'Requires immediate attention' : 'All SLAs on track',
      color: 'red',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>'
    },
    {
      label: 'Avg Response Time',
      value: metrics.avgResponseHours + 'h',
      meta: 'Target SLA: < 3.0h',
      color: 'sky',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>'
    },
    {
      label: 'Technician Utilization',
      value: metrics.overallUtilization + '%',
      meta: metrics.activeTechCount + ' of ' + metrics.technicians.length + ' active',
      color: 'amber',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>'
    }
  ];

  let html = '';
  for (const kpi of kpis) {
    html += `
      <div class="kpi-card">
        <div class="kpi-top">
          <div>
            <div class="kpi-label">${kpi.label}</div>
            <div class="kpi-value" style="margin-top: 8px;">${kpi.value}</div>
          </div>
          <div class="kpi-icon ${kpi.color}">${kpi.icon}</div>
        </div>
        <div class="kpi-meta">${kpi.meta}</div>
      </div>
    `;
  }
  container.innerHTML = html;
}

function attachChartTooltips(containerEl) {
  if (!containerEl) return;

  let tip = document.getElementById('chart-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'chart-tooltip';
    tip.className = 'chart-tooltip';
    document.body.appendChild(tip);
  }

  for (const el of containerEl.querySelectorAll('[data-tip]')) {
    el.onmouseenter = function () {
      tip.textContent = el.getAttribute('data-tip');
      tip.style.display = 'block';
    };
    el.onmousemove = function (e) {
      tip.style.left = (e.clientX + 12) + 'px';
      tip.style.top = (e.clientY - 28) + 'px';
    };
    el.onmouseleave = function () {
      tip.style.display = 'none';
    };
  }
}

// Draws the vertical grouped bar chart (Created vs Completed by Month) using SVG
function renderWorkOrderTrendChart(workOrders) {
  const container = document.getElementById('wo-trend-chart');
  if (!container) return;

  const monthMap = {};
  for (const wo of workOrders) {
    const ym = String(wo.createdDate || '').slice(0, 7);
    if (!ym) continue;
    if (!monthMap[ym]) {
      monthMap[ym] = { ym: ym, total: 0, completed: 0 };
    }
    monthMap[ym].total++;
    if (wo.status === 'Completed') {
      monthMap[ym].completed++;
    }
  }

  const months = Object.values(monthMap).sort(function (a, b) {
    return a.ym.localeCompare(b.ym);
  }).slice(-6);

  if (months.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No work order trend data available.</p></div>';
    return;
  }

  const width = 560;
  const height = 225;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  let maxVal = 4;
  for (const m of months) {
    if (m.total > maxVal) maxVal = m.total;
  }

  // Draw horizontal grid lines
  let gridLines = '';
  for (const ratio of [0, 0.25, 0.5, 0.75, 1]) {
    const y = padTop + chartH - ratio * chartH;
    const val = Math.round(ratio * maxVal);
    gridLines += `
      <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />
      <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${val}</text>
    `;
  }

  // Draw 2 bars (Total & Completed) for each month
  const groupWidth = chartW / months.length;
  const barW = Math.min(24, groupWidth * 0.28);
  let bars = '';

  for (let i = 0; i < months.length; i++) {
    const m = months[i];
    const centerX = padLeft + i * groupWidth + groupWidth / 2;
    const totalH = (m.total / maxVal) * chartH;
    const compH = (m.completed / maxVal) * chartH;
    const totalY = padTop + chartH - totalH;
    const compY = padTop + chartH - compH;

    const dateObj = new Date(m.ym + '-01T00:00:00');
    const label = isNaN(dateObj.getTime())
      ? m.ym
      : dateObj.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

    bars += `
      <g>
        <rect x="${centerX - barW - 3}" y="${totalY}" width="${barW}" height="${Math.max(totalH, 2)}" rx="4" fill="#2563eb" data-tip="${label}: ${m.total} Created Work Orders" />
        <rect x="${centerX + 3}" y="${compY}" width="${barW}" height="${Math.max(compH, 2)}" rx="4" fill="#10b981" data-tip="${label}: ${m.completed} Completed Work Orders" />
        <text x="${centerX}" y="${height - 10}" text-anchor="middle" font-size="11" fill="#475569" font-weight="600">${label}</text>
      </g>
    `;
  }

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Work Order Trend Chart">
      ${gridLines}
      ${bars}
    </svg>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-dot" style="background:#2563eb"></span>Created Work Orders</span>
      <span class="legend-item"><span class="legend-dot" style="background:#10b981"></span>Completed Work Orders</span>
    </div>
  `;
  attachChartTooltips(container);
}

// Draws the Service Performance Donut Chart by status using SVG
function renderServicePerformanceChart(workOrders) {
  const container = document.getElementById('service-performance-chart');
  if (!container) return;

  const statuses = [
    { key: 'Completed', color: '#10b981' },
    { key: 'In Progress', color: '#2563eb' },
    { key: 'Assigned', color: '#6366f1' },
    { key: 'New', color: '#0ea5e9' },
    { key: 'Overdue', color: '#ef4444' },
    { key: 'On Hold', color: '#f59e0b' },
    { key: 'Cancelled', color: '#94a3b8' }
  ];

  const counts = {};
  for (const s of statuses) counts[s.key] = 0;

  for (const wo of workOrders) {
    const eff = InsightUtils.getEffectiveWorkOrderStatus(wo);
    counts[eff] = (counts[eff] || 0) + 1;
  }

  const total = workOrders.length || 1;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  let segments = '';
  let statsHtml = '';

  for (const s of statuses) {
    const count = counts[s.key];
    if (count === 0) continue;

    const dash = (count / total) * circumference;
    const pct = Math.round((count / total) * 100);

    segments += `
      <circle
        cx="80" cy="80" r="${radius}"
        fill="none"
        stroke="${s.color}"
        stroke-width="20"
        stroke-dasharray="${dash} ${circumference - dash}"
        stroke-dashoffset="${-offset}"
        transform="rotate(-90 80 80)"
        data-tip="${s.key}: ${count} (${pct}%)"
      />
    `;
    offset += dash;

    statsHtml += `
      <div class="donut-stat-row">
        <span class="donut-stat-label">
          <span class="legend-dot" style="background:${s.color}"></span>
          ${s.key}
        </span>
        <strong class="tabular-nums">${count}</strong>
      </div>
    `;
  }

  const compPct = Math.round(((counts.Completed || 0) / total) * 100);

  container.innerHTML = `
    <div class="donut-layout">
      <svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="Service Performance Donut">
        <circle cx="80" cy="80" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="20" />
        ${segments}
        <text x="80" y="76" text-anchor="middle" font-size="22" font-weight="800" fill="#0b1e3d">${compPct}%</text>
        <text x="80" y="95" text-anchor="middle" font-size="11" fill="#64748b">Completed</text>
      </svg>
      <div class="donut-stats-list">${statsHtml}</div>
    </div>
  `;
  attachChartTooltips(container);
}

function renderTechnicianStatus(technicians) {
  const container = document.getElementById('tech-status-widget');
  if (!container) return;

  const statuses = ['On Duty', 'Available', 'On Leave', 'Unavailable'];
  let summaryHtml = '<div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-bottom:14px;">';

  for (const st of statuses) {
    let count = 0;
    for (const t of technicians) {
      if (t.status === st) count++;
    }
    summaryHtml += `
      <div style="padding:10px 12px; border:1px solid var(--border-color); border-radius:10px; display:flex; justify-content:space-between; align-items:center;">
        <span class="badge ${InsightUtils.toBadgeClass(st)}">${st}</span>
        <strong class="tabular-nums" style="font-size:1.05rem;">${count}</strong>
      </div>
    `;
  }
  summaryHtml += '</div>';

  let listHtml = '<div class="list-stack">';
  for (const t of technicians.slice(0, 5)) {
    listHtml += `
      <div style="display:flex; align-items:center; justify-content:space-between; font-size:0.84rem;">
        <div>
          <strong>${InsightUtils.escapeHtml(t.name)}</strong>
          <div class="text-muted" style="font-size:0.75rem;">${InsightUtils.escapeHtml(t.territory)} • ${InsightUtils.escapeHtml(t.specialization)}</div>
        </div>
        <span class="badge ${InsightUtils.toBadgeClass(t.status)}">${t.status}</span>
      </div>
    `;
  }
  listHtml += '</div>';

  container.innerHTML = summaryHtml + listHtml;
}

function renderTechnicianUtilization(techUtilList) {
  const container = document.getElementById('tech-utilization-widget');
  if (!container) return;

  const sorted = techUtilList.slice().sort(function (a, b) {
    return b.utilPct - a.utilPct;
  });

  let html = '<div class="list-stack">';
  for (const item of sorted.slice(0, 6)) {
    let fillClass = '';
    if (item.utilPct >= 80) fillClass = 'success';
    else if (item.utilPct < 35) fillClass = 'warning';

    html += `
      <div class="util-item">
        <div class="util-item-top">
          <span class="util-name">${InsightUtils.escapeHtml(item.tech.name)} <span class="util-meta">(${item.tech.territory})</span></span>
          <span class="tabular-nums" style="font-weight:700; font-size:0.8rem;">${item.utilPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${fillClass}" style="width:${item.utilPct}%"></div>
        </div>
      </div>
    `;
  }
  html += '</div>';
  container.innerHTML = html;
}

function renderInventoryWidget(inventory) {
  const container = document.getElementById('spare-parts-widget');
  if (!container) return;

  let totalUnits = 0;
  const lowStockItems = [];

  for (const part of inventory) {
    totalUnits += Number(part.quantity || 0);
    if (part.quantity <= part.minStock) {
      lowStockItems.push(part);
    }
  }

  const displayList = lowStockItems.length > 0 ? lowStockItems.slice(0, 4) : inventory.slice(0, 4);
  let itemsHtml = '';

  for (const p of displayList) {
    const badgeText = p.quantity === 0 ? 'Out of Stock' : (p.quantity <= p.minStock ? 'Low Stock' : 'In Stock');
    itemsHtml += `
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.83rem;">
        <div>
          <strong>${InsightUtils.escapeHtml(p.name)}</strong>
          <div class="text-muted" style="font-size:0.74rem;">${p.partNumber} • Min: ${p.minStock} ${p.unit}</div>
        </div>
        <span class="badge ${InsightUtils.toBadgeClass(badgeText)}">${p.quantity} ${p.unit}</span>
      </div>
    `;
  }

  container.innerHTML = `
    <div style="display:flex; gap:12px; margin-bottom:14px;">
      <div style="flex:1; padding:10px 12px; background:var(--bg-subtle); border-radius:10px;">
        <div class="text-muted" style="font-size:0.74rem;">Total SKUs / Units</div>
        <div style="font-size:1.1rem; font-weight:700; color:var(--navy-900);">${inventory.length} / ${totalUnits}</div>
      </div>
      <div style="flex:1; padding:10px 12px; background:${lowStockItems.length > 0 ? 'var(--warning-50)' : 'var(--success-50)'}; border-radius:10px;">
        <div class="text-muted" style="font-size:0.74rem;">Low Stock Alerts</div>
        <div style="font-size:1.1rem; font-weight:700; color:${lowStockItems.length > 0 ? 'var(--warning-600)' : 'var(--success-600)'};">${lowStockItems.length}</div>
      </div>
    </div>
    <div class="list-stack">${itemsHtml}</div>
  `;
}

function renderRecentActivity() {
  const container = document.getElementById('recent-activity-widget');
  if (!container) return;

  const activities = InsightStorage.getActivities().slice(0, 6);
  if (activities.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No recent activity logged.</p></div>';
    return;
  }

  let html = '';
  for (const act of activities) {
    html += `
      <div class="activity-item">
        <div class="activity-icon">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg>
        </div>
        <div class="activity-body">
          <h5>${InsightUtils.escapeHtml(act.title)}</h5>
          <p>${InsightUtils.escapeHtml(act.details)}</p>
          <div class="activity-time">${InsightUtils.formatDateTime(act.timestamp)}</div>
        </div>
      </div>
    `;
  }
  container.innerHTML = html;
}

function renderDashboard() {
  const metrics = computeDashboardMetrics();
  renderKpis(metrics);
  renderWorkOrderTrendChart(metrics.workOrders);
  renderServicePerformanceChart(metrics.workOrders);
  renderTechnicianStatus(metrics.technicians);
  renderTechnicianUtilization(metrics.techUtilList);
  renderInventoryWidget(metrics.inventory);
  renderRecentActivity();
}

document.addEventListener('DOMContentLoaded', function () {
  InsightApp.bootstrapPage({
    pageKey: 'dashboard',
    title: 'Operations Dashboard',
    subtitle: 'Real-time overview of Maharashtra field service operations',
    onReady: function () {
      renderDashboard();
      const exportBtn = document.getElementById('dashboard-export-btn');
      if (exportBtn) {
        exportBtn.onclick = function () {
          InsightStorage.exportAllDataAsJson();
          InsightApp.showToast('JSON backup downloaded.', 'success');
        };
      }
    }
  });
});
