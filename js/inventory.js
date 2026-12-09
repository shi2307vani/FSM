// InsightPro - Parts & Tools Inventory Page (inventory.js)

let editingPartId = null;
let restockingPartId = null;

function renderInventorySummary(inventory) {
  const kpiEl = document.getElementById('inv-summary-kpis');
  const bannerEl = document.getElementById('inv-low-stock-banner');

  let totalUnits = 0;
  let totalValue = 0;
  const lowStock = [];

  for (const p of inventory) {
    const qty = Number(p.quantity || 0);
    const cost = Number(p.unitCost || 0);
    totalUnits += qty;
    totalValue += qty * cost;
    if (qty <= p.minStock) lowStock.push(p);
  }

  kpiEl.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total Spare Part SKUs</div>
      <div class="kpi-value">${inventory.length}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total Stock Units</div>
      <div class="kpi-value text-primary">${totalUnits}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Low / Out of Stock</div>
      <div class="kpi-value ${lowStock.length > 0 ? 'text-warning' : 'text-success'}">${lowStock.length}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Inventory Valuation</div>
      <div class="kpi-value">₹${totalValue.toLocaleString('en-IN')}</div>
    </div>
  `;

  if (lowStock.length > 0) {
    const names = [];
    for (const p of lowStock) {
      names.push(p.name + ' (' + p.quantity + ' ' + p.unit + ')');
    }
    bannerEl.classList.remove('hidden');
    bannerEl.innerHTML = `
      <div>
        <strong>Low Stock Alert (${lowStock.length} item${lowStock.length > 1 ? 's' : ''})</strong>
        <span>${names.join(' • ')}</span>
      </div>
    `;
  } else {
    bannerEl.classList.add('hidden');
  }
}

function getFilteredParts() {
  const inventory = InsightStorage.getInventory();
  const search = document.getElementById('inv-search').value.trim().toLowerCase();
  const category = document.getElementById('inv-filter-category').value;
  const stockFilter = document.getElementById('inv-filter-stock').value;

  const result = [];
  for (const p of inventory) {
    if (search) {
      const match =
        p.id.toLowerCase().includes(search) ||
        p.name.toLowerCase().includes(search) ||
        p.partNumber.toLowerCase().includes(search) ||
        p.warehouse.toLowerCase().includes(search);
      if (!match) continue;
    }
    if (category && p.category !== category) continue;
    if (stockFilter === 'low' && p.quantity > p.minStock) continue;
    if (stockFilter === 'ok' && p.quantity <= p.minStock) continue;
    result.push(p);
  }
  return result;
}

function renderTransactionsTable() {
  const txns = InsightStorage.getTransactions();
  const tbody = document.getElementById('inv-txn-body');

  if (txns.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>No inventory transactions recorded yet.</p></div></td></tr>';
    return;
  }

  let html = '';
  for (const t of txns.slice(0, 25)) {
    const isRestock = t.type === 'Restocked';
    html += `
      <tr>
        <td><span class="id-pill">${t.id}</span></td>
        <td class="tabular-nums">${InsightUtils.formatDateTime(t.date)}</td>
        <td><strong>${InsightUtils.escapeHtml(t.partName)}</strong> <span class="text-muted">(${t.partId})</span></td>
        <td><span class="badge ${isRestock ? 'badge-completed' : 'badge-on-hold'}">${t.type}</span></td>
        <td class="tabular-nums"><strong>${isRestock ? '+' : '-'}${t.quantity}</strong></td>
        <td>${t.workOrderId ? '<span class="id-pill">' + t.workOrderId + '</span>' : '—'}</td>
        <td class="text-muted">${InsightUtils.escapeHtml(t.notes || '')}</td>
      </tr>
    `;
  }
  tbody.innerHTML = html;
}

function renderInventoryPage() {
  const allParts = InsightStorage.getInventory();
  const filtered = getFilteredParts();

  renderInventorySummary(allParts);
  document.getElementById('inv-table-count').textContent = 'Showing ' + filtered.length + ' of ' + allParts.length + ' spare parts';

  const tbody = document.getElementById('inv-table-body');
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9"><div class="empty-state"><h4>No spare parts match your filter</h4></div></td></tr>';
  } else {
    let html = '';
    for (const p of filtered) {
      const statusLabel = p.quantity === 0 ? 'Out of Stock' : (p.quantity <= p.minStock ? 'Low Stock' : 'In Stock');
      html += `
        <tr>
          <td><span class="id-pill">${p.id}</span></td>
          <td>
            <div style="font-weight:600; color:var(--navy-900);">${InsightUtils.escapeHtml(p.name)}</div>
            <div class="text-muted" style="font-size:0.76rem;">PN: ${InsightUtils.escapeHtml(p.partNumber)}</div>
          </td>
          <td>${InsightUtils.escapeHtml(p.category)}</td>
          <td>${InsightUtils.escapeHtml(p.warehouse)}</td>
          <td class="tabular-nums"><strong>${p.quantity}</strong> ${InsightUtils.escapeHtml(p.unit)}</td>
          <td class="tabular-nums text-muted">${p.minStock} ${InsightUtils.escapeHtml(p.unit)}</td>
          <td class="tabular-nums">₹${Number(p.unitCost || 0).toLocaleString('en-IN')}</td>
          <td><span class="badge ${InsightUtils.toBadgeClass(statusLabel)}">${statusLabel}</span></td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-sm btn-secondary" onclick="openRestockModal('${p.id}')">+ Stock</button>
              <button type="button" class="action-icon-btn" onclick="openPartModal('${p.id}')" title="Edit Part" aria-label="Edit Part">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
              <button type="button" class="action-icon-btn danger" onclick="deletePartRow('${p.id}')" title="Delete Part" aria-label="Delete Part">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }
    tbody.innerHTML = html;
  }

  renderTransactionsTable();
}

function openPartModal(partId) {
  const inventory = InsightStorage.getInventory();
  for (const el of document.querySelectorAll('#part-form .form-error')) el.textContent = '';

  if (partId) {
    const part = inventory.find(function (p) { return p.id === partId; });
    if (!part) return;
    editingPartId = part.id;
    document.getElementById('part-modal-title').textContent = 'Edit Spare Part (' + part.id + ')';
    document.getElementById('part-id').value = part.id;
    document.getElementById('part-number').value = part.partNumber;
    document.getElementById('part-name').value = part.name;
    document.getElementById('part-category').value = part.category;
    document.getElementById('part-warehouse').value = part.warehouse;
    document.getElementById('part-qty').value = part.quantity;
    document.getElementById('part-min-stock').value = part.minStock;
    document.getElementById('part-unit').value = part.unit;
    document.getElementById('part-cost').value = part.unitCost;
  } else {
    editingPartId = null;
    document.getElementById('part-modal-title').textContent = 'Add Spare Part';
    document.getElementById('part-form').reset();
    document.getElementById('part-id').value = InsightUtils.generateUniqueId('PART-', inventory, 3);
    document.getElementById('part-unit').value = 'pcs';
    document.getElementById('part-min-stock').value = '5';
  }

  document.getElementById('part-form-modal').classList.add('open');
}

function savePart(event) {
  event.preventDefault();
  for (const el of document.querySelectorAll('#part-form .form-error')) el.textContent = '';

  const id = document.getElementById('part-id').value.trim();
  const partNumber = document.getElementById('part-number').value.trim();
  const name = document.getElementById('part-name').value.trim();
  const category = document.getElementById('part-category').value;
  const warehouse = document.getElementById('part-warehouse').value.trim();
  const quantity = Number(document.getElementById('part-qty').value);
  const minStock = Number(document.getElementById('part-min-stock').value);
  const unit = document.getElementById('part-unit').value.trim() || 'pcs';
  const unitCost = Number(document.getElementById('part-cost').value) || 0;

  let valid = true;
  if (!partNumber) { document.getElementById('err-part-number').textContent = 'Part number is required.'; valid = false; }
  if (!name) { document.getElementById('err-part-name').textContent = 'Part name is required.'; valid = false; }
  if (!warehouse) { document.getElementById('err-part-warehouse').textContent = 'Warehouse is required.'; valid = false; }
  if (isNaN(quantity) || quantity < 0) { document.getElementById('err-part-qty').textContent = 'Enter a valid quantity.'; valid = false; }
  if (isNaN(minStock) || minStock < 0) { document.getElementById('err-part-min-stock').textContent = 'Enter a valid min stock.'; valid = false; }

  if (!valid) return;

  const payload = {
    id: id,
    partNumber: partNumber,
    name: name,
    category: category,
    warehouse: warehouse,
    quantity: quantity,
    minStock: minStock,
    unit: unit,
    unitCost: unitCost
  };

  try {
    if (editingPartId) {
      InsightStorage.updatePart(editingPartId, payload);
      InsightApp.showToast('Spare part ' + name + ' updated.', 'success');
    } else {
      InsightStorage.addPart(payload);
      InsightApp.showToast('Spare part ' + name + ' added.', 'success');
    }
    document.getElementById('part-form-modal').classList.remove('open');
    InsightApp.renderShell('inventory', 'Parts & Tools Inventory', 'Spare parts stock & work order consumption');
    renderInventoryPage();
  } catch (error) {
    InsightApp.showToast(error.message, 'error');
  }
}

function openConsumeModal() {
  let woOptions = '<option value="">Select Work Order</option>';
  for (const w of InsightStorage.getWorkOrders()) {
    if (w.status !== 'Cancelled') {
      woOptions += `<option value="${w.id}">${w.id} — ${InsightUtils.escapeHtml(w.title)}</option>`;
    }
  }

  let partOptions = '<option value="">Select Spare Part</option>';
  for (const p of InsightStorage.getInventory()) {
    if (p.quantity > 0) {
      partOptions += `<option value="${p.id}">${InsightUtils.escapeHtml(p.name)} (Avail: ${p.quantity} ${p.unit})</option>`;
    }
  }

  document.getElementById('consume-wo').innerHTML = woOptions;
  document.getElementById('consume-part').innerHTML = partOptions;
  document.getElementById('consume-form').reset();
  document.getElementById('consume-qty').value = '1';
  for (const el of document.querySelectorAll('#consume-form .form-error')) el.textContent = '';
  document.getElementById('consume-modal').classList.add('open');
}

function saveConsumeParts(event) {
  event.preventDefault();
  for (const el of document.querySelectorAll('#consume-form .form-error')) el.textContent = '';

  const woId = document.getElementById('consume-wo').value;
  const partId = document.getElementById('consume-part').value;
  const qty = Number(document.getElementById('consume-qty').value);
  const notes = document.getElementById('consume-notes').value.trim();

  if (!woId) { document.getElementById('err-consume-wo').textContent = 'Select a work order.'; return; }
  if (!partId) { document.getElementById('err-consume-part').textContent = 'Select a spare part.'; return; }
  if (isNaN(qty) || qty <= 0) { document.getElementById('err-consume-qty').textContent = 'Quantity must be at least 1.'; return; }

  try {
    InsightStorage.consumePartsForWorkOrder([{ partId: partId, quantity: qty }], woId, notes);
    InsightApp.showToast('Recorded ' + qty + ' unit(s) used for ' + woId + '.', 'success');
    document.getElementById('consume-modal').classList.remove('open');
    InsightApp.renderShell('inventory', 'Parts & Tools Inventory', 'Spare parts stock & work order consumption');
    renderInventoryPage();
  } catch (error) {
    document.getElementById('err-consume-qty').textContent = error.message;
    InsightApp.showToast(error.message, 'error');
  }
}

function openRestockModal(partId) {
  const part = InsightStorage.getInventory().find(function (p) { return p.id === partId; });
  if (!part) return;
  restockingPartId = part.id;
  document.getElementById('restock-title').textContent = 'Restock ' + part.id;
  document.getElementById('restock-part-info').textContent = part.name + ' • Current stock: ' + part.quantity + ' ' + part.unit;
  document.getElementById('restock-qty').value = '5';
  document.getElementById('restock-notes').value = '';
  document.getElementById('err-restock-qty').textContent = '';
  document.getElementById('restock-modal').classList.add('open');
}

function saveRestock(event) {
  event.preventDefault();
  const qty = Number(document.getElementById('restock-qty').value);
  const notes = document.getElementById('restock-notes').value.trim();

  if (isNaN(qty) || qty <= 0) {
    document.getElementById('err-restock-qty').textContent = 'Enter a positive quantity.';
    return;
  }

  try {
    InsightStorage.restockPart(restockingPartId, qty, notes);
    InsightApp.showToast('Stock increased by +' + qty + '.', 'success');
    document.getElementById('restock-modal').classList.remove('open');
    InsightApp.renderShell('inventory', 'Parts & Tools Inventory', 'Spare parts stock & work order consumption');
    renderInventoryPage();
  } catch (error) {
    InsightApp.showToast(error.message, 'error');
  }
}

function deletePartRow(id) {
  InsightApp.confirmAction('Delete Spare Part', 'Delete spare part ' + id + ' from catalog?', function () {
    InsightStorage.deletePart(id);
    InsightApp.showToast('Part ' + id + ' deleted.', 'success');
    InsightApp.renderShell('inventory', 'Parts & Tools Inventory', 'Spare parts stock & work order consumption');
    renderInventoryPage();
  });
}

function setupInventoryEvents() {
  document.getElementById('btn-add-part').onclick = function () { openPartModal(null); };
  document.getElementById('part-modal-close').onclick = function () { document.getElementById('part-form-modal').classList.remove('open'); };
  document.getElementById('part-form-cancel').onclick = function () { document.getElementById('part-form-modal').classList.remove('open'); };
  document.getElementById('part-form').onsubmit = savePart;

  document.getElementById('btn-consume-part').onclick = openConsumeModal;
  document.getElementById('consume-close').onclick = function () { document.getElementById('consume-modal').classList.remove('open'); };
  document.getElementById('consume-cancel').onclick = function () { document.getElementById('consume-modal').classList.remove('open'); };
  document.getElementById('consume-form').onsubmit = saveConsumeParts;

  document.getElementById('restock-close').onclick = function () { document.getElementById('restock-modal').classList.remove('open'); };
  document.getElementById('restock-cancel').onclick = function () { document.getElementById('restock-modal').classList.remove('open'); };
  document.getElementById('restock-form').onsubmit = saveRestock;

  for (const id of ['inv-search', 'inv-filter-category', 'inv-filter-stock']) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', renderInventoryPage);
      el.addEventListener('change', renderInventoryPage);
    }
  }

  document.getElementById('inv-clear-filters').onclick = function () {
    document.getElementById('inv-search').value = '';
    document.getElementById('inv-filter-category').value = '';
    document.getElementById('inv-filter-stock').value = '';
    renderInventoryPage();
  };

  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) document.getElementById('inv-search').value = params.get('search');
}

document.addEventListener('DOMContentLoaded', function () {
  InsightApp.bootstrapPage({
    pageKey: 'inventory',
    title: 'Parts & Tools Inventory',
    subtitle: 'Spare parts stock & work order consumption',
    onReady: function () {
      setupInventoryEvents();
      renderInventoryPage();
    }
  });
});
