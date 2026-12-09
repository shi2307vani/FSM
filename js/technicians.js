// InsightPro - Technician Management Page (technicians.js)

let editingTechId = null;

function getRegionForTerritory(territory) {
  for (const item of InsightStorage.TERRITORY_CATALOG) {
    if (item.city === territory) return item.region;
  }
  return 'Maharashtra';
}

function renderTechnicianKpis(technicians) {
  const container = document.getElementById('tech-summary-kpis');
  if (!container) return;

  let available = 0;
  let onDuty = 0;
  let unavailable = 0;

  for (const t of technicians) {
    if (t.status === 'Available') available++;
    else if (t.status === 'On Duty') onDuty++;
    else unavailable++;
  }

  container.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total Technicians</div>
      <div class="kpi-value">${technicians.length}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Available Now</div>
      <div class="kpi-value text-success">${available}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">On Duty</div>
      <div class="kpi-value text-primary">${onDuty}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">On Leave / Unavailable</div>
      <div class="kpi-value text-warning">${unavailable}</div>
    </div>
  `;
}

function getFilteredTechnicians() {
  const technicians = InsightStorage.getTechnicians();
  const search = document.getElementById('tech-search').value.trim().toLowerCase();
  const status = document.getElementById('tech-filter-status').value;
  const territory = document.getElementById('tech-filter-territory').value;

  const result = [];
  for (const t of technicians) {
    if (search) {
      const match =
        t.id.toLowerCase().includes(search) ||
        t.name.toLowerCase().includes(search) ||
        t.specialization.toLowerCase().includes(search) ||
        t.email.toLowerCase().includes(search) ||
        t.territory.toLowerCase().includes(search);
      if (!match) continue;
    }
    if (status && t.status !== status) continue;
    if (territory && t.territory !== territory) continue;
    result.push(t);
  }
  return result;
}

function renderTechniciansGrid() {
  const allTechs = InsightStorage.getTechnicians();
  const workOrders = InsightStorage.getWorkOrders();
  const filtered = getFilteredTechnicians();

  renderTechnicianKpis(allTechs);

  const grid = document.getElementById('tech-cards-grid');
  if (!grid) return;

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="card" style="grid-column: 1 / -1;"><div class="empty-state"><h4>No technicians found</h4></div></div>';
    return;
  }

  let html = '';
  for (const tech of filtered) {
    const nameParts = tech.name.split(' ');
    const initials = ((nameParts[0] ? nameParts[0][0] : '') + (nameParts[1] ? nameParts[1][0] : '')).toUpperCase();

    let assignedCount = 0;
    let completedCount = 0;
    for (const wo of workOrders) {
      if (wo.technicianId === tech.id) {
        if (wo.status === 'Completed') completedCount++;
        else if (wo.status !== 'Cancelled') assignedCount++;
      }
    }

    html += `
      <article class="tech-card">
        <div class="tech-card-header">
          <div class="tech-avatar">${InsightUtils.escapeHtml(initials)}</div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <strong style="font-size:0.98rem; color:var(--navy-900);">${InsightUtils.escapeHtml(tech.name)}</strong>
              <span class="badge ${InsightUtils.toBadgeClass(tech.status)}">${tech.status}</span>
            </div>
            <div class="text-muted" style="font-size:0.78rem;">${tech.id} • ${InsightUtils.escapeHtml(tech.specialization)}</div>
          </div>
        </div>

        <div style="font-size:0.82rem; color:var(--text-secondary); display:flex; flex-direction:column; gap:4px;">
          <div><strong>Territory:</strong> ${InsightUtils.escapeHtml(tech.territory)} (${InsightUtils.escapeHtml(tech.region)})</div>
          <div><strong>Phone:</strong> ${InsightUtils.escapeHtml(tech.phone)}</div>
          <div><strong>Email:</strong> ${InsightUtils.escapeHtml(tech.email)}</div>
        </div>

        <div class="tech-metrics-row">
          <div>
            <div class="tech-metric-val tabular-nums">${assignedCount}</div>
            <div class="tech-metric-lbl">Assigned</div>
          </div>
          <div>
            <div class="tech-metric-val tabular-nums text-success">${completedCount}</div>
            <div class="tech-metric-lbl">Completed</div>
          </div>
          <div>
            <div class="tech-metric-val tabular-nums">${tech.rating || '4.5'}★</div>
            <div class="tech-metric-lbl">Rating</div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:4px; border-top:1px solid var(--bg-subtle);">
          <button type="button" class="btn btn-sm btn-secondary" onclick="viewTechProfile('${tech.id}')">View Profile</button>
          <div class="row-actions">
            <button type="button" class="action-icon-btn" onclick="openTechModal('${tech.id}')" title="Edit Technician" aria-label="Edit Technician">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button type="button" class="action-icon-btn danger" onclick="deleteTechCard('${tech.id}')" title="Delete Technician" aria-label="Delete Technician">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  grid.innerHTML = html;
}

function clearTechErrors() {
  for (const el of document.querySelectorAll('#tech-form .form-error')) el.textContent = '';
  for (const el of document.querySelectorAll('#tech-form .form-control')) el.classList.remove('is-invalid');
}

function showTechError(inputId, errorId, msg) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (input) input.classList.add('is-invalid');
  if (err) err.textContent = msg;
}

function openTechModal(techId) {
  clearTechErrors();
  const technicians = InsightStorage.getTechnicians();

  if (techId) {
    const tech = technicians.find(function (t) { return t.id === techId; });
    if (!tech) return;
    editingTechId = tech.id;
    document.getElementById('tech-modal-title').textContent = 'Edit Technician (' + tech.id + ')';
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
    editingTechId = null;
    document.getElementById('tech-modal-title').textContent = 'Add New Technician';
    document.getElementById('tech-form').reset();
    document.getElementById('tech-id').value = InsightUtils.generateUniqueId('TECH-', technicians, 3);
    document.getElementById('tech-status').value = 'Available';
    document.getElementById('tech-experience').value = '3';
    document.getElementById('tech-rating').value = '4.5';
  }

  document.getElementById('tech-form-modal').classList.add('open');
}

function closeTechModal() {
  document.getElementById('tech-form-modal').classList.remove('open');
}

function saveTechnician(event) {
  event.preventDefault();
  clearTechErrors();

  const id = document.getElementById('tech-id').value.trim();
  const status = document.getElementById('tech-status').value;
  const name = document.getElementById('tech-name').value.trim();
  const phone = document.getElementById('tech-phone').value.trim();
  const email = document.getElementById('tech-email').value.trim();
  const specialization = document.getElementById('tech-specialization').value.trim();
  const territory = document.getElementById('tech-territory').value;
  const experienceYears = Number(document.getElementById('tech-experience').value) || 0;
  const rating = Number(document.getElementById('tech-rating').value) || 4.5;

  let valid = true;
  if (name.length < 2) { showTechError('tech-name', 'err-tech-name', 'Name is required.'); valid = false; }
  if (!InsightUtils.validatePhone(phone)) { showTechError('tech-phone', 'err-tech-phone', 'Enter a valid 10–15 digit phone.'); valid = false; }
  if (!InsightUtils.validateEmail(email)) { showTechError('tech-email', 'err-tech-email', 'Enter a valid email address.'); valid = false; }
  if (!specialization) { showTechError('tech-specialization', 'err-tech-specialization', 'Specialization is required.'); valid = false; }
  if (!territory) { showTechError('tech-territory', 'err-tech-territory', 'Select a territory.'); valid = false; }

  for (const t of InsightStorage.getTechnicians()) {
    if (t.email.toLowerCase() === email.toLowerCase() && t.id !== editingTechId) {
      showTechError('tech-email', 'err-tech-email', 'This email is already used by another technician.');
      valid = false;
    }
  }

  if (!valid) return;

  const payload = {
    id: id,
    name: name,
    phone: phone,
    email: email,
    specialization: specialization,
    territory: territory,
    region: getRegionForTerritory(territory),
    status: status,
    experienceYears: experienceYears,
    rating: Math.min(5, Math.max(1, rating))
  };

  try {
    if (editingTechId) {
      InsightStorage.updateTechnician(editingTechId, payload);
      InsightApp.showToast('Technician ' + payload.name + ' updated.', 'success');
    } else {
      const created = InsightStorage.addTechnician(payload);
      InsightApp.showToast('Technician ' + created.name + ' added.', 'success');
    }
    closeTechModal();
    renderTechniciansGrid();
  } catch (error) {
    InsightApp.showToast(error.message, 'error');
  }
}

function viewTechProfile(techId) {
  const tech = InsightStorage.getTechnicians().find(function (t) { return t.id === techId; });
  if (!tech) return;

  const assigned = [];
  const completed = [];
  for (const wo of InsightStorage.getWorkOrders()) {
    if (wo.technicianId === tech.id) {
      if (wo.status === 'Completed') completed.push(wo);
      else if (wo.status !== 'Cancelled') assigned.push(wo);
    }
  }

  let assignedHtml = '<p class="text-muted" style="font-size:0.84rem; margin-bottom:14px;">No active assigned work orders.</p>';
  if (assigned.length > 0) {
    assignedHtml = '<ul style="display:flex; flex-direction:column; gap:6px; margin-bottom:14px;">';
    for (const wo of assigned) {
      const eff = InsightUtils.getEffectiveWorkOrderStatus(wo);
      assignedHtml += `
        <li style="padding:8px 10px; background:var(--bg-subtle); border-radius:8px; display:flex; justify-content:space-between; font-size:0.83rem;">
          <span><strong>${wo.id}</strong> — ${InsightUtils.escapeHtml(wo.title)}</span>
          <span class="badge ${InsightUtils.toBadgeClass(eff)}">${eff}</span>
        </li>
      `;
    }
    assignedHtml += '</ul>';
  }

  let completedHtml = '<p class="text-muted" style="font-size:0.84rem;">No completed work orders yet.</p>';
  if (completed.length > 0) {
    completedHtml = '<ul style="display:flex; flex-direction:column; gap:6px;">';
    for (const wo of completed) {
      completedHtml += `
        <li style="padding:8px 10px; background:var(--success-50); border-radius:8px; display:flex; justify-content:space-between; font-size:0.83rem;">
          <span><strong>${wo.id}</strong> — ${InsightUtils.escapeHtml(wo.title)}</span>
          <span class="text-muted">${InsightUtils.formatDate(wo.dueDate)}</span>
        </li>
      `;
    }
    completedHtml += '</ul>';
  }

  document.getElementById('tech-profile-title').textContent = tech.name + ' (' + tech.id + ')';
  document.getElementById('tech-profile-body').innerHTML = `
    <div class="detail-grid" style="margin-bottom:16px;">
      <div class="detail-item"><label>Status</label><p><span class="badge ${InsightUtils.toBadgeClass(tech.status)}">${tech.status}</span></p></div>
      <div class="detail-item"><label>Territory &amp; Region</label><p>${InsightUtils.escapeHtml(tech.territory)} (${InsightUtils.escapeHtml(tech.region)})</p></div>
      <div class="detail-item"><label>Specialization</label><p>${InsightUtils.escapeHtml(tech.specialization)}</p></div>
      <div class="detail-item"><label>Experience / Rating</label><p>${tech.experienceYears || 0} yrs • ${tech.rating || 4.5} ★</p></div>
      <div class="detail-item"><label>Phone</label><p>${InsightUtils.escapeHtml(tech.phone)}</p></div>
      <div class="detail-item"><label>Email</label><p>${InsightUtils.escapeHtml(tech.email)}</p></div>
    </div>
    <h4 style="font-size:0.9rem; color:var(--navy-900); margin-bottom:8px;">Assigned Open Work Orders (${assigned.length})</h4>
    ${assignedHtml}
    <h4 style="font-size:0.9rem; color:var(--navy-900); margin-bottom:8px;">Completed Work Orders (${completed.length})</h4>
    ${completedHtml}
  `;

  document.getElementById('tech-profile-modal').classList.add('open');
}

function deleteTechCard(id) {
  InsightApp.confirmAction('Delete Technician', 'Remove technician ' + id + '? Open assigned work orders will become unassigned.', function () {
    InsightStorage.deleteTechnician(id);
    InsightApp.showToast('Technician ' + id + ' removed.', 'success');
    renderTechniciansGrid();
  });
}

function setupTechnicianEvents() {
  document.getElementById('btn-new-tech').onclick = function () { openTechModal(null); };
  document.getElementById('tech-modal-close').onclick = closeTechModal;
  document.getElementById('tech-form-cancel').onclick = closeTechModal;
  document.getElementById('tech-form').onsubmit = saveTechnician;

  document.getElementById('tech-profile-close').onclick = function () {
    document.getElementById('tech-profile-modal').classList.remove('open');
  };
  document.getElementById('tech-profile-close-btn').onclick = function () {
    document.getElementById('tech-profile-modal').classList.remove('open');
  };

  for (const id of ['tech-search', 'tech-filter-status', 'tech-filter-territory']) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderTechniciansGrid);
      el.addEventListener('change', renderTechniciansGrid);
    }
  }

  document.getElementById('tech-clear-filters').onclick = function () {
    document.getElementById('tech-search').value = '';
    document.getElementById('tech-filter-status').value = '';
    document.getElementById('tech-filter-territory').value = '';
    renderTechniciansGrid();
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) document.getElementById('tech-search').value = params.get('search');
}

document.addEventListener('DOMContentLoaded', function () {
  InsightApp.bootstrapPage({
    pageKey: 'technicians',
    title: 'Technician Management',
    subtitle: 'Workforce directory, availability & territory coverage',
    onReady: function () {
      setupTechnicianEvents();
      renderTechniciansGrid();
    }
  });
});
