// InsightPro - Simple Data Storage & Helper Functions (storage.js)
// Uses browser localStorage to save and load data.

const STORAGE_KEYS = {
  INITIALIZED: 'insightpro_initialized',
  WORK_ORDERS: 'insightpro_workorders',
  TECHNICIANS: 'insightpro_technicians',
  INVENTORY: 'insightpro_inventory',
  TRANSACTIONS: 'insightpro_inventory_transactions',
  ACTIVITIES: 'insightpro_recent_activities'
};

// Maharashtra cities and their regions (used for Technician region lookup)
const TERRITORY_CATALOG = [
  { city: 'Pune', region: 'Western Maharashtra' },
  { city: 'Mumbai', region: 'Konkan' },
  { city: 'Nashik', region: 'North Maharashtra' },
  { city: 'Chhatrapati Sambhajinagar', region: 'Marathwada' },
  { city: 'Kolhapur', region: 'Western Maharashtra' },
  { city: 'Nagpur', region: 'Vidarbha' }
];

// ---------- Date & Text Helper Functions ----------

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const text = dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00';
  const date = new Date(text);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '—';
  const date = new Date(dateTimeStr);
  if (isNaN(date.getTime())) return dateTimeStr;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Prevents user text from breaking HTML templates
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Converts "In Progress" -> "badge-in-progress" for CSS styling
function toBadgeClass(label) {
  return 'badge-' + String(label || 'low').toLowerCase().replace(/\s+/g, '-');
}

function validateEmail(email) {
  const text = String(email || '').trim();
  return text.includes('@') && text.includes('.');
}

function validatePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

// Generates the next unique ID like WO-2026-021 or TECH-111
function generateUniqueId(prefix, existingItems, padLength) {
  const pad = padLength || 3;
  let maxNumber = 0;

  for (const item of existingItems) {
    const parts = String(item.id || '').split('-');
    const lastPart = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastPart) && lastPart > maxNumber) {
      maxNumber = lastPart;
    }
  }

  return prefix + String(maxNumber + 1).padStart(pad, '0');
}

function isUniqueId(id, items) {
  const cleanId = String(id || '').trim().toUpperCase();
  for (const item of items) {
    if (String(item.id || '').trim().toUpperCase() === cleanId) {
      return false;
    }
  }
  return true;
}

// Marks an open work order as "Overdue" if its due date has passed
function getEffectiveWorkOrderStatus(wo) {
  if (!wo) return 'New';
  if (wo.status === 'Completed' || wo.status === 'Cancelled') {
    return wo.status;
  }
  if (wo.dueDate && wo.dueDate < getTodayDateString()) {
    return 'Overdue';
  }
  return wo.status;
}

// ---------- Basic localStorage Read / Write ----------

function readList(key) {
  try {
    const text = localStorage.getItem(key);
    if (!text) return [];
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Error reading localStorage:', error);
    return [];
  }
}

function writeList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch (error) {
    console.error('Error saving to localStorage:', error);
    return false;
  }
}

// ---------- First-Time Initialization from JSON Files ----------

async function fetchJsonFile(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load ' + url);
  }
  return response.json();
}

function buildInitialHistory(workOrders, inventory) {
  const transactions = [];
  const activities = [];
  let txnNum = 1;
  let actNum = 1;

  for (const wo of workOrders) {
    if (wo.status === 'Completed' && wo.completionDetails) {
      const partsUsed = wo.completionDetails.partsUsed || [];
      for (const item of partsUsed) {
        transactions.push({
          id: 'TXN-' + String(txnNum++).padStart(4, '0'),
          partId: item.partId,
          partName: item.partName,
          type: 'Consumed',
          quantity: Number(item.quantity) || 1,
          workOrderId: wo.id,
          date: wo.completionDetails.completedAt || wo.dueDate + 'T12:00',
          notes: 'Used in ' + wo.id
        });
      }

      activities.push({
        id: 'ACT-' + String(actNum++).padStart(4, '0'),
        title: 'Completed ' + wo.id,
        details: wo.title + ' (' + wo.customer + ')',
        timestamp: wo.completionDetails.completedAt || wo.dueDate + 'T15:00'
      });
    } else if (wo.status === 'In Progress') {
      activities.push({
        id: 'ACT-' + String(actNum++).padStart(4, '0'),
        title: 'Work in progress: ' + wo.id,
        details: wo.title + ' in ' + wo.territory,
        timestamp: wo.createdDate + 'T10:30'
      });
    }
  }

  if (inventory.length > 0) {
    transactions.unshift({
      id: 'TXN-' + String(txnNum++).padStart(4, '0'),
      partId: inventory[0].id,
      partName: inventory[0].name,
      type: 'Restocked',
      quantity: 12,
      workOrderId: '',
      date: '2026-11-25T09:30',
      notes: 'Monthly warehouse replenishment'
    });
  }

  return { transactions: transactions, activities: activities.slice(0, 20) };
}

async function initStorage(basePath) {
  if (localStorage.getItem(STORAGE_KEYS.INITIALIZED) === 'true') {
    return { ok: true };
  }

  const prefix = basePath || './';
  try {
    const workOrders = await fetchJsonFile(prefix + 'data/workorders.json');
    const technicians = await fetchJsonFile(prefix + 'data/technicians.json');
    const inventory = await fetchJsonFile(prefix + 'data/inventory.json');
    const history = buildInitialHistory(workOrders, inventory);

    writeList(STORAGE_KEYS.WORK_ORDERS, workOrders);
    writeList(STORAGE_KEYS.TECHNICIANS, technicians);
    writeList(STORAGE_KEYS.INVENTORY, inventory);
    writeList(STORAGE_KEYS.TRANSACTIONS, history.transactions);
    writeList(STORAGE_KEYS.ACTIVITIES, history.activities);
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');

    return { ok: true };
  } catch (error) {
    console.error('Failed to load JSON data:', error);
    return { ok: false, error: error.message };
  }
}

async function resetToSampleData(basePath) {
  for (const key of Object.values(STORAGE_KEYS)) {
    localStorage.removeItem(key);
  }
  return initStorage(basePath);
}

function logActivity(title, details) {
  const activities = readList(STORAGE_KEYS.ACTIVITIES);
  activities.unshift({
    id: generateUniqueId('ACT-', activities, 4),
    title: title,
    details: details || '',
    timestamp: new Date().toISOString().slice(0, 16)
  });
  writeList(STORAGE_KEYS.ACTIVITIES, activities.slice(0, 30));
}

// ---------- Work Orders CRUD ----------

function getWorkOrders() {
  return readList(STORAGE_KEYS.WORK_ORDERS);
}

function addWorkOrder(workOrder) {
  const list = getWorkOrders();
  const newOrder = {
    ...workOrder,
    id: workOrder.id || generateUniqueId('WO-2026-', list, 3)
  };
  if (!isUniqueId(newOrder.id, list)) {
    throw new Error('Work Order ID "' + newOrder.id + '" already exists.');
  }
  list.unshift(newOrder);
  writeList(STORAGE_KEYS.WORK_ORDERS, list);
  logActivity('Created ' + newOrder.id, newOrder.title + ' (' + newOrder.customer + ')');
  return newOrder;
}

function updateWorkOrder(id, updates) {
  const list = getWorkOrders();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      list[i] = { ...list[i], ...updates };
      writeList(STORAGE_KEYS.WORK_ORDERS, list);
      logActivity('Updated ' + id, 'Status: ' + list[i].status + ' | Priority: ' + list[i].priority);
      return list[i];
    }
  }
  throw new Error('Work Order "' + id + '" was not found.');
}

function deleteWorkOrder(id) {
  const list = getWorkOrders();
  const remaining = [];
  let deletedOrder = null;

  for (const wo of list) {
    if (wo.id === id) {
      deletedOrder = wo;
    } else {
      remaining.push(wo);
    }
  }

  if (!deletedOrder) return false;
  writeList(STORAGE_KEYS.WORK_ORDERS, remaining);
  logActivity('Deleted ' + id, deletedOrder.title);
  return true;
}

// ---------- Technicians CRUD ----------

function getTechnicians() {
  return readList(STORAGE_KEYS.TECHNICIANS);
}

function addTechnician(tech) {
  const list = getTechnicians();
  const newTech = {
    ...tech,
    id: tech.id || generateUniqueId('TECH-', list, 3)
  };
  if (!isUniqueId(newTech.id, list)) {
    throw new Error('Technician ID "' + newTech.id + '" already exists.');
  }
  list.push(newTech);
  writeList(STORAGE_KEYS.TECHNICIANS, list);
  logActivity('Added technician ' + newTech.name, newTech.id + ' • ' + newTech.territory);
  return newTech;
}

function updateTechnician(id, updates) {
  const list = getTechnicians();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      list[i] = { ...list[i], ...updates };
      writeList(STORAGE_KEYS.TECHNICIANS, list);
      logActivity('Updated ' + list[i].name, 'Status: ' + list[i].status + ' • ' + list[i].territory);
      return list[i];
    }
  }
  throw new Error('Technician "' + id + '" was not found.');
}

function deleteTechnician(id) {
  const list = getTechnicians();
  const remaining = [];
  let deletedTech = null;

  for (const tech of list) {
    if (tech.id === id) {
      deletedTech = tech;
    } else {
      remaining.push(tech);
    }
  }

  if (!deletedTech) return false;
  writeList(STORAGE_KEYS.TECHNICIANS, remaining);

  // Unassign deleted technician from any open work orders
  const workOrders = getWorkOrders();
  for (const wo of workOrders) {
    if (wo.technicianId === id && wo.status !== 'Completed' && wo.status !== 'Cancelled') {
      wo.technicianId = '';
      if (wo.status === 'Assigned') wo.status = 'New';
    }
  }
  writeList(STORAGE_KEYS.WORK_ORDERS, workOrders);

  logActivity('Removed technician ' + deletedTech.name, deletedTech.id);
  return true;
}

// ---------- Inventory & Transactions CRUD ----------

function getInventory() {
  return readList(STORAGE_KEYS.INVENTORY);
}

function getTransactions() {
  return readList(STORAGE_KEYS.TRANSACTIONS);
}

function getActivities() {
  return readList(STORAGE_KEYS.ACTIVITIES);
}

function addPart(part) {
  const list = getInventory();
  const newPart = {
    ...part,
    id: part.id || generateUniqueId('PART-', list, 3),
    quantity: Number(part.quantity) || 0,
    minStock: Number(part.minStock) || 0,
    unitCost: Number(part.unitCost) || 0,
    lastUpdated: getTodayDateString()
  };

  if (!isUniqueId(newPart.id, list)) {
    throw new Error('Part ID "' + newPart.id + '" already exists.');
  }

  for (const existing of list) {
    if (existing.partNumber.trim().toLowerCase() === newPart.partNumber.trim().toLowerCase()) {
      throw new Error('Part Number "' + newPart.partNumber + '" already exists.');
    }
  }

  list.push(newPart);
  writeList(STORAGE_KEYS.INVENTORY, list);

  if (newPart.quantity > 0) {
    const txns = getTransactions();
    txns.unshift({
      id: generateUniqueId('TXN-', txns, 4),
      partId: newPart.id,
      partName: newPart.name,
      type: 'Restocked',
      quantity: newPart.quantity,
      workOrderId: '',
      date: new Date().toISOString().slice(0, 16),
      notes: 'Initial stock added'
    });
    writeList(STORAGE_KEYS.TRANSACTIONS, txns);
  }

  logActivity('Added spare part ' + newPart.name, newPart.id + ' • Qty: ' + newPart.quantity);
  return newPart;
}

function updatePart(id, updates) {
  const list = getInventory();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      list[i] = {
        ...list[i],
        ...updates,
        quantity: Number(updates.quantity),
        minStock: Number(updates.minStock),
        unitCost: Number(updates.unitCost),
        lastUpdated: getTodayDateString()
      };
      writeList(STORAGE_KEYS.INVENTORY, list);
      logActivity('Updated part ' + list[i].name, 'Stock: ' + list[i].quantity + ' ' + list[i].unit);
      return list[i];
    }
  }
  throw new Error('Part "' + id + '" was not found.');
}

function deletePart(id) {
  const list = getInventory();
  const remaining = [];
  let deletedPart = null;

  for (const part of list) {
    if (part.id === id) {
      deletedPart = part;
    } else {
      remaining.push(part);
    }
  }

  if (!deletedPart) return false;
  writeList(STORAGE_KEYS.INVENTORY, remaining);
  logActivity('Deleted part ' + deletedPart.name, deletedPart.id);
  return true;
}

function restockPart(partId, addQuantity, notes) {
  const qty = Number(addQuantity);
  if (isNaN(qty) || qty <= 0) {
    throw new Error('Restock quantity must be greater than zero.');
  }

  const inventory = getInventory();
  for (const part of inventory) {
    if (part.id === partId) {
      part.quantity += qty;
      part.lastUpdated = getTodayDateString();
      writeList(STORAGE_KEYS.INVENTORY, inventory);

      const txns = getTransactions();
      txns.unshift({
        id: generateUniqueId('TXN-', txns, 4),
        partId: part.id,
        partName: part.name,
        type: 'Restocked',
        quantity: qty,
        workOrderId: '',
        date: new Date().toISOString().slice(0, 16),
        notes: notes || 'Stock replenishment'
      });
      writeList(STORAGE_KEYS.TRANSACTIONS, txns);
      logActivity('Restocked ' + part.name, '+' + qty + ' ' + part.unit + ' added');
      return part;
    }
  }

  throw new Error('Part "' + partId + '" not found.');
}

function consumePartsForWorkOrder(partsList, workOrderId, customNotes) {
  if (!Array.isArray(partsList) || partsList.length === 0) return [];
  const inventory = getInventory();
  const txns = getTransactions();

  for (const usage of partsList) {
    const qty = Number(usage.quantity);
    if (isNaN(qty) || qty <= 0) {
      throw new Error('Part quantity must be greater than zero.');
    }

    const part = inventory.find(function (p) { return p.id === usage.partId; });
    if (!part) {
      throw new Error('Selected part no longer exists.');
    }
    if (part.quantity < qty) {
      throw new Error('Not enough stock for "' + part.name + '". Available: ' + part.quantity);
    }

    part.quantity -= qty;
    part.lastUpdated = getTodayDateString();

    txns.unshift({
      id: generateUniqueId('TXN-', txns, 4),
      partId: part.id,
      partName: part.name,
      type: 'Consumed',
      quantity: qty,
      workOrderId: workOrderId || '',
      date: new Date().toISOString().slice(0, 16),
      notes: customNotes || 'Consumed in ' + workOrderId
    });
  }

  writeList(STORAGE_KEYS.INVENTORY, inventory);
  writeList(STORAGE_KEYS.TRANSACTIONS, txns);
  return partsList;
}

// ---------- JSON Backup Export & Import ----------

function exportAllDataAsJson() {
  const backup = {
    application: 'InsightPro - Field Service Management System',
    exportedAt: new Date().toISOString(),
    data: {
      workorders: getWorkOrders(),
      technicians: getTechnicians(),
      inventory: getInventory(),
      transactions: getTransactions(),
      activities: getActivities()
    }
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'insightpro-backup-' + getTodayDateString() + '.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function importAllDataFromJson(rawJsonText) {
  try {
    const parsed = JSON.parse(rawJsonText);
    const dataObj = parsed && parsed.data ? parsed.data : parsed;

    if (!dataObj || !Array.isArray(dataObj.workorders) || !Array.isArray(dataObj.technicians) || !Array.isArray(dataObj.inventory)) {
      return {
        success: false,
        message: 'Invalid backup file. Must include workorders, technicians, and inventory arrays.'
      };
    }

    writeList(STORAGE_KEYS.WORK_ORDERS, dataObj.workorders);
    writeList(STORAGE_KEYS.TECHNICIANS, dataObj.technicians);
    writeList(STORAGE_KEYS.INVENTORY, dataObj.inventory);
    writeList(STORAGE_KEYS.TRANSACTIONS, Array.isArray(dataObj.transactions) ? dataObj.transactions : []);
    writeList(STORAGE_KEYS.ACTIVITIES, Array.isArray(dataObj.activities) ? dataObj.activities : []);
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');

    return {
      success: true,
      message: 'Backup imported successfully!'
    };
  } catch (error) {
    return { success: false, message: 'JSON Error: ' + error.message };
  }
}

// Public objects used by all pages
const InsightStorage = {
  TERRITORY_CATALOG: TERRITORY_CATALOG,
  init: initStorage,
  resetToSampleData: resetToSampleData,
  getWorkOrders: getWorkOrders,
  addWorkOrder: addWorkOrder,
  updateWorkOrder: updateWorkOrder,
  deleteWorkOrder: deleteWorkOrder,
  getTechnicians: getTechnicians,
  addTechnician: addTechnician,
  updateTechnician: updateTechnician,
  deleteTechnician: deleteTechnician,
  getInventory: getInventory,
  getTransactions: getTransactions,
  getActivities: getActivities,
  addPart: addPart,
  updatePart: updatePart,
  deletePart: deletePart,
  restockPart: restockPart,
  consumePartsForWorkOrder: consumePartsForWorkOrder,
  exportAllDataAsJson: exportAllDataAsJson,
  importAllDataFromJson: importAllDataFromJson
};

const InsightUtils = {
  getTodayDateString: getTodayDateString,
  formatDate: formatDate,
  formatDateTime: formatDateTime,
  escapeHtml: escapeHtml,
  toBadgeClass: toBadgeClass,
  validateEmail: validateEmail,
  validatePhone: validatePhone,
  generateUniqueId: generateUniqueId,
  getEffectiveWorkOrderStatus: getEffectiveWorkOrderStatus
};
