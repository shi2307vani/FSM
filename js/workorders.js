// InsightPro - Work Order Management Page (workorders.js)

let editingWorkOrderId = null;

function renderWorkOrderKpis(workOrders) {
  const container = document.getElementById('wo-summary-kpis');
  if (!container) return;

  let open = 0;
  let overdue = 0;
  let completed = 0;

  for (const wo of workOrders) {
    const status = InsightUtils.getEffectiveWorkOrderStatus(wo);
    if (status === 'Completed') {
      completed++;
    } else if (status === 'Overdue') {
      overdue++;
      open++;
    } else if (status !== 'Cancelled') {
      open++;
    }
  }

  container.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total Work Orders</div>
      <div class="kpi-value">${workOrders.length}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Active / Open</div>
      <div class="kpi-value text-primary">${open}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Overdue (SLA Alert)</div>
      <div class="kpi-value text-danger">${overdue}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Completed</div>
      <div class="kpi-value text-success">${completed}</div>
    </div>
  `;
}

function getFilteredWorkOrders() {
  const workOrders = InsightStorage.getWorkOrders();
  const technicians = InsightStorage.getTechnicians();

  const search = document.getElementById('wo-search').value.trim().toLowerCase();
  const statusFilter = document.getElementById('wo-filter-status').value;
  const priorityFilter = document.getElementById('wo-filter-priority').value;
  const dateFilter = document.getElementById('wo-filter-date').value;

  const result = [];

  for (const wo of workOrders) {
    const effectiveStatus = InsightUtils.getEffectiveWorkOrderStatus(wo);
    const tech = technicians.find(function (t) { return t.id === wo.technicianId; });
    const techName = tech ? tech.name.toLowerCase() : '';

    if (search) {
      const match =
        wo.id.toLowerCase().includes(search) ||
        wo.title.toLowerCase().includes(search) ||
        wo.customer.toLowerCase().includes(search) ||
        wo.territory.toLowerCase().includes(search) ||
        techName.includes(search);
      if (!match) continue;
    }

    if (statusFilter && effectiveStatus !== statusFilter) continue;
    if (priorityFilter && wo.priority !== priorityFilter) continue;
    if (dateFilter && wo.dueDate !== dateFilter && wo.createdDate !== dateFilter) continue;

    result.push(wo);
  }

  return result;
}

function renderWorkOrderTable() {
  const allOrders = InsightStorage.getWorkOrders();
  const technicians = InsightStorage.getTechnicians();
  const filtered = getFilteredWorkOrders();

  renderWorkOrderKpis(allOrders);

  const countEl = document.getElementById('wo-table-count');
  if (countEl) {
    countEl.textContent = 'Showing ' + filtered.length + ' of ' + allOrders.length + ' work orders';
  }

  const tbody = document.getElementById('wo-table-body');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9"><div class="empty-state"><h4>No work orders match your filters</h4></div></td></tr>';
    return;
  }

  let rowsHtml = '';
  for (const wo of filtered) {
    const status = InsightUtils.getEffectiveWorkOrderStatus(wo);
    const tech = technicians.find(function (t) { return t.id === wo.technicianId; });

    rowsHtml += `
      <tr>
        <td><span class="id-pill">${InsightUtils.escapeHtml(wo.id)}</span></td>
        <td>
          <div style="font-weight:600; color:var(--navy-900);">${InsightUtils.escapeHtml(wo.title)}</div>
          <div class="text-muted" style="font-size:0.76rem;">${InsightUtils.escapeHtml(wo.customer)}</div>
        </td>
        <td>${InsightUtils.escapeHtml(wo.serviceType)}</td>
        <td>${InsightUtils.escapeHtml(wo.territory)}</td>
        <td>${tech ? InsightUtils.escapeHtml(tech.name) : '<span class="text-muted">Unassigned</span>'}</td>
        <td><span class="badge ${InsightUtils.toBadgeClass(wo.priority)}">${wo.priority}</span></td>
        <td class="tabular-nums" style="font-size:0.78rem;">
          <div>Created: ${InsightUtils.formatDate(wo.createdDate)}</div>
          <div class="${status === 'Overdue' ? 'text-danger' : 'text-muted'}">Due: ${InsightUtils.formatDate(wo.dueDate)}</div>
        </td>
        <td><span class="badge ${InsightUtils.toBadgeClass(status)}">${status}</span></td>
        <td>
          <div class="row-actions">
            <button type="button" class="action-icon-btn" onclick="viewWorkOrder('${wo.id}')" title="View Details" aria-label="View Details">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button type="button" class="action-icon-btn" onclick="openWorkOrderModal('${wo.id}')" title="Edit Work Order" aria-label="Edit Work Order">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button type="button" class="action-icon-btn danger" onclick="deleteWorkOrderRow('${wo.id}')" title="Delete Work Order" aria-label="Delete Work Order">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  tbody.innerHTML = rowsHtml;
}

function populateTechnicianDropdown(selectedTechId) {
  const select = document.getElementById('wo-technician');
  const technicians = InsightStorage.getTechnicians();

  let html = '<option value="">-- Unassigned --</option>';
  for (const tech of technicians) {
    const selected = tech.id === selectedTechId ? 'selected' : '';
    html += `<option value="${tech.id}" ${selected}>${InsightUtils.escapeHtml(tech.name)} (${tech.territory} • ${tech.status})</option>`;
  }
  select.innerHTML = html;
}

function clearWorkOrderErrors() {
  for (const el of document.querySelectorAll('#wo-form .form-error')) {
    el.textContent = '';
  }
  for (const el of document.querySelectorAll('#wo-form .form-control')) {
    el.classList.remove('is-invalid');
  }
}

function showWorkOrderError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (input) input.classList.add('is-invalid');
  if (err) err.textContent = message;
}

function openWorkOrderModal(workOrderId) {
  clearWorkOrderErrors();
  const workOrders = InsightStorage.getWorkOrders();
  const today = InsightUtils.getTodayDateString();

  if (workOrderId) {
    const wo = workOrders.find(function (w) { return w.id === workOrderId; });
    if (!wo) return;

    editingWorkOrderId = wo.id;
    document.getElementById('wo-modal-title').textContent = 'Edit Work Order (' + wo.id + ')';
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
    document.getElementById('wo-estimated-hours').value = wo.estimatedHours || 3;
    document.getElementById('wo-created-date').value = wo.createdDate;
    document.getElementById('wo-due-date').value = wo.dueDate;
    document.getElementById('wo-description').value = wo.description || '';
    populateTechnicianDropdown(wo.technicianId);
  } else {
    editingWorkOrderId = null;
    document.getElementById('wo-modal-title').textContent = 'Create New Work Order';
    document.getElementById('wo-form').reset();
    document.getElementById('wo-id').value = InsightUtils.generateUniqueId('WO-2026-', workOrders, 3);
    document.getElementById('wo-created-date').value = today;
    document.getElementById('wo-due-date').value = today;
    document.getElementById('wo-priority').value = 'Medium';
    document.getElementById('wo-status').value = 'New';
    document.getElementById('wo-estimated-hours').value = '3';
    populateTechnicianDropdown('');
  }

  document.getElementById('wo-form-modal').classList.add('open');
}

function closeWorkOrderModal() {
  document.getElementById('wo-form-modal').classList.remove('open');
}

function saveWorkOrder(event) {
  event.preventDefault();
  clearWorkOrderErrors();

  const id = document.getElementById('wo-id').value.trim();
  const serviceType = document.getElementById('wo-service-type').value.trim();
  const title = document.getElementById('wo-title').value.trim();
  const customer = document.getElementById('wo-customer').value.trim();
  const territory = document.getElementById('wo-territory').value.trim();
  const contactPerson = document.getElementById('wo-contact-person').value.trim();
  const contactPhone = document.getElementById('wo-contact-phone').value.trim();
  const locationAddress = document.getElementById('wo-address').value.trim();
  const priority = document.getElementById('wo-priority').value;
  let status = document.getElementById('wo-status').value;
  const technicianId = document.getElementById('wo-technician').value;
  const estimatedHours = Number(document.getElementById('wo-estimated-hours').value) || 2;
  const createdDate = document.getElementById('wo-created-date').value;
  const dueDate = document.getElementById('wo-due-date').value;
  const description = document.getElementById('wo-description').value.trim();

  let isValid = true;
  if (!serviceType) { showWorkOrderError('wo-service-type', 'err-wo-service-type', 'Select a service type.'); isValid = false; }
  if (title.length < 3) { showWorkOrderError('wo-title', 'err-wo-title', 'Title must be at least 3 characters.'); isValid = false; }
  if (!customer) { showWorkOrderError('wo-customer', 'err-wo-customer', 'Customer name is required.'); isValid = false; }
  if (!territory) { showWorkOrderError('wo-territory', 'err-wo-territory', 'Select a territory.'); isValid = false; }
  if (!contactPerson) { showWorkOrderError('wo-contact-person', 'err-wo-contact-person', 'Contact person is required.'); isValid = false; }
  if (!InsightUtils.validatePhone(contactPhone)) { showWorkOrderError('wo-contact-phone', 'err-wo-contact-phone', 'Enter a valid 10-digit phone.'); isValid = false; }
  if (!locationAddress) { showWorkOrderError('wo-address', 'err-wo-address', 'Site address is required.'); isValid = false; }
  if (!createdDate) { showWorkOrderError('wo-created-date', 'err-wo-created-date', 'Work order date is required.'); isValid = false; }
  if (!dueDate) {
    showWorkOrderError('wo-due-date', 'err-wo-due-date', 'Due date is required.');
    isValid = false;
  } else if (createdDate && dueDate < createdDate) {
    showWorkOrderError('wo-due-date', 'err-wo-due-date', 'Due date cannot be before creation date.');
    isValid = false;
  }

  if ((status === 'Assigned' || status === 'In Progress') && !technicianId) {
    showWorkOrderError('wo-technician', 'err-wo-technician', 'Assign a technician for this status.');
    isValid = false;
  }

  if (technicianId) {
    const tech = InsightStorage.getTechnicians().find(function (t) { return t.id === technicianId; });
    if (tech && (tech.status === 'On Leave' || tech.status === 'Unavailable')) {
      showWorkOrderError('wo-technician', 'err-wo-technician', tech.name + ' is ' + tech.status + '.');
      isValid = false;
    }
    if (status === 'New') status = 'Assigned';
  }

  if (!isValid) return;

  const payload = {
    id: id,
    title: title,
    customer: customer,
    contactPerson: contactPerson,
    contactPhone: contactPhone,
    serviceType: serviceType,
    territory: territory,
    locationAddress: locationAddress,
    priority: priority,
    status: status,
    technicianId: technicianId,
    createdDate: createdDate,
    dueDate: dueDate,
    estimatedHours: estimatedHours,
    description: description
  };

  try {
    if (editingWorkOrderId) {
      InsightStorage.updateWorkOrder(editingWorkOrderId, payload);
      InsightApp.showToast('Work order ' + editingWorkOrderId + ' updated.', 'success');
    } else {
      payload.responseTimeHours = technicianId ? 1.5 : 0;
      payload.completionDetails = null;
      const created = InsightStorage.addWorkOrder(payload);
      InsightApp.showToast('Work order ' + created.id + ' created.', 'success');
    }
    closeWorkOrderModal();
    InsightApp.renderShell('workorders', 'Work Order Management', 'Create, assign, and track service requests');
    renderWorkOrderTable();
  } catch (error) {
    InsightApp.showToast(error.message, 'error');
  }
}

function viewWorkOrder(workOrderId) {
  const wo = InsightStorage.getWorkOrders().find(function (w) { return w.id === workOrderId; });
  if (!wo) return;

  const tech = InsightStorage.getTechnicians().find(function (t) { return t.id === wo.technicianId; });
  const status = InsightUtils.getEffectiveWorkOrderStatus(wo);

  document.getElementById('wo-view-title').textContent = wo.id + ' — Work Order Details';
  document.getElementById('wo-view-body').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item full-width"><label>Title</label><p>${InsightUtils.escapeHtml(wo.title)}</p></div>
      <div class="detail-item"><label>Status</label><p><span class="badge ${InsightUtils.toBadgeClass(status)}">${status}</span></p></div>
      <div class="detail-item"><label>Priority</label><p><span class="badge ${InsightUtils.toBadgeClass(wo.priority)}">${wo.priority}</span></p></div>
      <div class="detail-item"><label>Customer</label><p>${InsightUtils.escapeHtml(wo.customer)}</p></div>
      <div class="detail-item"><label>Service Type</label><p>${InsightUtils.escapeHtml(wo.serviceType)}</p></div>
      <div class="detail-item"><label>Contact</label><p>${InsightUtils.escapeHtml(wo.contactPerson)} (${InsightUtils.escapeHtml(wo.contactPhone)})</p></div>
      <div class="detail-item"><label>Assigned Technician</label><p>${tech ? InsightUtils.escapeHtml(tech.name) : 'Unassigned'}</p></div>
      <div class="detail-item"><label>Territory</label><p>${InsightUtils.escapeHtml(wo.territory)}</p></div>
      <div class="detail-item"><label>Created / Due Date</label><p>${InsightUtils.formatDate(wo.createdDate)} → ${InsightUtils.formatDate(wo.dueDate)}</p></div>
      <div class="detail-item full-width"><label>Site Address</label><p>${InsightUtils.escapeHtml(wo.locationAddress)}</p></div>
      <div class="detail-item full-width"><label>Description</label><p>${InsightUtils.escapeHtml(wo.description || 'No description provided.')}</p></div>
    </div>
  `;

  document.getElementById('wo-view-modal').classList.add('open');
}

function deleteWorkOrderRow(id) {
  InsightApp.confirmAction('Delete Work Order', 'Delete work order ' + id + '?', function () {
    InsightStorage.deleteWorkOrder(id);
    InsightApp.showToast('Work order ' + id + ' deleted.', 'success');
    InsightApp.renderShell('workorders', 'Work Order Management', 'Create, assign, and track service requests');
    renderWorkOrderTable();
  });
}

function setupWorkOrderEvents() {
  document.getElementById('btn-new-workorder').onclick = function () { openWorkOrderModal(null); };
  document.getElementById('wo-modal-close').onclick = closeWorkOrderModal;
  document.getElementById('wo-form-cancel').onclick = closeWorkOrderModal;
  document.getElementById('wo-form').onsubmit = saveWorkOrder;

  document.getElementById('wo-view-close').onclick = function () {
    document.getElementById('wo-view-modal').classList.remove('open');
  };
  document.getElementById('wo-view-close-btn').onclick = function () {
    document.getElementById('wo-view-modal').classList.remove('open');
  };

  for (const id of ['wo-search', 'wo-filter-status', 'wo-filter-priority', 'wo-filter-date']) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderWorkOrderTable);
      el.addEventListener('change', renderWorkOrderTable);
    }
  }

  document.getElementById('wo-clear-filters').onclick = function () {
    document.getElementById('wo-search').value = '';
    document.getElementById('wo-filter-status').value = '';
    document.getElementById('wo-filter-priority').value = '';
    document.getElementById('wo-filter-date').value = '';
    renderWorkOrderTable();
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) document.getElementById('wo-search').value = params.get('search');
  if (params.get('action') === 'new') openWorkOrderModal(null);
}

document.addEventListener('DOMContentLoaded', function () {
  InsightApp.bootstrapPage({
    pageKey: 'workorders',
    title: 'Work Order Management',
    subtitle: 'Create, assign, and track service requests',
    onReady: function () {
      setupWorkOrderEvents();
      renderWorkOrderTable();
    }
  });
});
