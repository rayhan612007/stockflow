import { getInventoryLogs, getProducts, subscribe } from '../state.js';
import {
  STOCK_STATUS,
  decreaseStock,
  getStockStatus,
  increaseStock,
  updateLowStockThreshold,
} from '../inventoryService.js';
import { escapeHtml, formatDate } from '../utils.js';
import { showToast } from '../toastAndModal.js';
import { renderEmpty } from '../renderState.js';
import { exportInventoryLevels, exportStockHistory } from '../csv.js';

const STATUS_LABELS = {
  [STOCK_STATUS.IN_STOCK]: 'In stock',
  [STOCK_STATUS.LOW_STOCK]: 'Low stock',
  [STOCK_STATUS.OUT_OF_STOCK]: 'Out of stock',
};

const STATUS_BADGES = {
  [STOCK_STATUS.IN_STOCK]: 'badge-ok',
  [STOCK_STATUS.LOW_STOCK]: 'badge-warning',
  [STOCK_STATUS.OUT_OF_STOCK]: 'badge-danger',
};

function statusBadge(product) {
  const status = getStockStatus(product);
  return `<span class="badge ${STATUS_BADGES[status]}">${STATUS_LABELS[status]}</span>`;
}

function inventoryRow(product) {
  return `
    <tr>
      <td>
        <div class="product-cell">
          <strong>${escapeHtml(product.name)}</strong>
          <span class="sku">${escapeHtml(product.sku)}</span>
        </div>
      </td>
      <td class="align-right"><strong>${product.stock}</strong></td>
      <td class="align-right">${product.lowStockThreshold}</td>
      <td>${statusBadge(product)}</td>
      <td class="align-right">
        <div class="row-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-action="adjust" data-id="${product.id}">Adjust</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="threshold" data-id="${product.id}">Threshold</button>
        </div>
      </td>
    </tr>
  `;
}

function historyRow(log, product) {
  const positive = Number(log.quantity) >= 0;
  return `
    <tr>
      <td class="nowrap">${escapeHtml(formatDate(log.timestamp))}</td>
      <td>
        <div class="product-cell">
          <strong>${escapeHtml(product?.name || 'Deleted product')}</strong>
          <span class="sku">${escapeHtml(product?.sku || '')}</span>
        </div>
      </td>
      <td class="align-right">
        <span class="stock-change ${positive ? 'is-positive' : 'is-negative'}">${positive ? '+' : ''}${log.quantity}</span>
      </td>
      <td class="muted">${escapeHtml(log.reason)}</td>
    </tr>
  `;
}

export function mountInventory(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="stat-grid stat-grid-3">
      <article class="stat-card">
        <div class="stat-card-top">
          <span class="stat-icon stat-icon-green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg>
          </span>
          <span class="stat-label">In stock</span>
        </div>
        <strong class="stat-value" id="inv-in">0</strong>
        <span class="stat-hint">Healthy products</span>
      </article>
      <article class="stat-card">
        <div class="stat-card-top">
          <span class="stat-icon stat-icon-orange">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.2 2.7 17.5A1.8 1.8 0 0 0 4.3 20h15.4a1.8 1.8 0 0 0 1.6-2.5L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
          </span>
          <span class="stat-label">Low stock</span>
        </div>
        <strong class="stat-value" id="inv-low">0</strong>
        <span class="stat-hint">At or below threshold</span>
      </article>
      <article class="stat-card">
        <div class="stat-card-top">
          <span class="stat-icon stat-icon-red">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/></svg>
          </span>
          <span class="stat-label">Out of stock</span>
        </div>
        <strong class="stat-value" id="inv-out">0</strong>
        <span class="stat-hint">Needs restocking</span>
      </article>
    </div>

    <div class="toolbar">
      <div class="field grow">
        <label for="inv-search">Search</label>
        <input id="inv-search" class="input" type="search" placeholder="Search by name or SKU..." autocomplete="off" />
      </div>
      <div class="field">
        <label for="inv-sort">Sort by</label>
        <select id="inv-sort" class="input">
          <option value="name">Name</option>
          <option value="stock">Stock</option>
        </select>
      </div>
      <div class="field">
        <label for="inv-direction">Order</label>
        <select id="inv-direction" class="input">
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </div>
    </div>

    <section class="card panel">
      <div class="card-head">
        <div>
          <h2>Stock levels</h2>
          <p class="muted">Adjust quantities and low-stock thresholds.</p>
        </div>
        <div class="segmented" id="inv-status-pills" aria-label="Stock filter">
          <button type="button" class="seg-pill is-active" data-status="All">All</button>
          <button type="button" class="seg-pill" data-status="${STOCK_STATUS.LOW_STOCK}">Low stock</button>
          <button type="button" class="seg-pill" data-status="${STOCK_STATUS.OUT_OF_STOCK}">Out of stock</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Product</th>
              <th class="align-right">Stock</th>
              <th class="align-right">Threshold</th>
              <th>Status</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="inv-rows"></tbody>
        </table>
      </div>
      <div id="inv-empty" hidden></div>
    </section>

    <section class="card panel">
      <div class="card-head">
        <div>
          <h2>Stock adjustment history</h2>
          <p class="muted">Most recent changes first.</p>
        </div>
        <button class="text-link" type="button" data-action="export-history">Export history</button>
      </div>
      <div class="table-wrap">
        <table class="table table-compact">
          <thead>
            <tr>
              <th>Date</th>
              <th>Product</th>
              <th class="align-right">Change</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody id="history-rows"></tbody>
        </table>
      </div>
      <div id="history-empty" hidden></div>
    </section>

    <dialog id="adjust-dialog" class="dialog">
      <form id="adjust-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2>Adjust stock</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="adjust-product" class="muted"></p>
          <p id="adjust-error" class="form-error" hidden></p>
          <div class="form-grid">
            <div class="field">
              <label for="adjust-mode">Action</label>
              <select id="adjust-mode" name="mode" class="input">
                <option value="increase">Increase</option>
                <option value="decrease">Decrease</option>
              </select>
            </div>
            <div class="field">
              <label for="adjust-quantity">Quantity</label>
              <input id="adjust-quantity" name="quantity" class="input" type="number" min="1" step="1" value="1" />
            </div>
            <div class="field span-2">
              <label for="adjust-reason">Reason</label>
              <input id="adjust-reason" name="reason" class="input" type="text" placeholder="e.g. Supplier delivery" />
            </div>
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Save adjustment</button>
        </footer>
      </form>
    </dialog>

    <dialog id="threshold-dialog" class="dialog">
      <form id="threshold-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2>Low-stock threshold</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="threshold-product" class="muted"></p>
          <p id="threshold-error" class="form-error" hidden></p>
          <div class="field">
            <label for="threshold-value">Threshold</label>
            <input id="threshold-value" name="threshold" class="input" type="number" min="0" step="1" />
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Save threshold</button>
        </footer>
      </form>
    </dialog>
  `;

  const searchInput = root.querySelector('#inv-search');
  const statusPills = root.querySelector('#inv-status-pills');
  const sortSelect = root.querySelector('#inv-sort');
  const directionSelect = root.querySelector('#inv-direction');
  const rows = root.querySelector('#inv-rows');
  const empty = root.querySelector('#inv-empty');
  const inCount = root.querySelector('#inv-in');
  const lowCount = root.querySelector('#inv-low');
  const outCount = root.querySelector('#inv-out');
  const historyRows = root.querySelector('#history-rows');
  const historyEmpty = root.querySelector('#history-empty');

  const adjustDialog = root.querySelector('#adjust-dialog');
  const adjustForm = root.querySelector('#adjust-form');
  const adjustProduct = root.querySelector('#adjust-product');
  const adjustError = root.querySelector('#adjust-error');

  const thresholdDialog = root.querySelector('#threshold-dialog');
  const thresholdForm = root.querySelector('#threshold-form');
  const thresholdProduct = root.querySelector('#threshold-product');
  const thresholdError = root.querySelector('#threshold-error');

  let activeStatus = 'All';
  let activeProductId = null;

  function setActiveStatus(status) {
    activeStatus = status;

    statusPills.querySelectorAll('[data-status]').forEach((pill) => {
      const isActive = pill.dataset.status === status;
      pill.classList.toggle('is-active', isActive);
    });
  }

  function filteredProducts() {
    const term = searchInput.value.trim().toLowerCase();
    const sortBy = sortSelect.value;
    const direction = directionSelect.value === 'desc' ? -1 : 1;

    const products = getProducts().filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.sku.toLowerCase().includes(term);

      const matchesStatus =
        activeStatus === 'All' || getStockStatus(product) === activeStatus;

      return matchesSearch && matchesStatus;
    });

    products.sort((a, b) => {
      if (sortBy === 'stock') return (a.stock - b.stock) * direction;
      return a.name.localeCompare(b.name) * direction;
    });

    return products;
  }

  function renderStats() {
    const products = getProducts();
    const inStockCount = products.filter(
      (product) => getStockStatus(product) === STOCK_STATUS.IN_STOCK,
    ).length;
    const lowStockCount = products.filter(
      (product) => getStockStatus(product) === STOCK_STATUS.LOW_STOCK,
    ).length;
    const outOfStockCount = products.filter(
      (product) => getStockStatus(product) === STOCK_STATUS.OUT_OF_STOCK,
    ).length;

    inCount.textContent = inStockCount;
    lowCount.textContent = lowStockCount;
    outCount.textContent = outOfStockCount;
  }

  function renderRows() {
    const products = filteredProducts();
    const hasProducts = getProducts().length > 0;

    rows.innerHTML = products.map(inventoryRow).join('');
    empty.hidden = products.length > 0;

    if (products.length) {
      empty.innerHTML = '';
      return;
    }

    empty.innerHTML = hasProducts
      ? renderEmpty('No products match your filters.', 'Try another search or stock filter.', [
          { label: 'Clear filters', action: 'clear-filters' },
        ])
      : renderEmpty('No products to manage yet.', 'Add products before adjusting inventory.', [
          { label: 'Add product', view: 'products', variant: 'primary' },
        ]);
  }

  function renderHistory() {
    const logs = getInventoryLogs().slice(0, 8);
    const products = new Map(getProducts().map((product) => [product.id, product]));

    historyRows.innerHTML = logs.map((log) => historyRow(log, products.get(log.productId))).join('');
    historyEmpty.hidden = logs.length > 0;
    historyEmpty.innerHTML = logs.length
      ? ''
      : renderEmpty('No stock changes yet.', 'Adjustments will appear here.', [
          { label: 'View products', view: 'products' },
        ]);
  }

  function render() {
    renderStats();
    renderRows();
    renderHistory();
  }

  function showError(node, message) {
    node.textContent = message;
    node.hidden = false;
  }

  function clearError(node) {
    node.textContent = '';
    node.hidden = true;
  }

  function openAdjust(product) {
    activeProductId = product.id;
    adjustProduct.textContent = `${product.name} - ${product.stock} in stock`;
    adjustForm.reset();
    clearError(adjustError);
    adjustDialog.showModal();
  }

  function openThreshold(product) {
    activeProductId = product.id;
    thresholdProduct.textContent = `${product.name} - current threshold ${product.lowStockThreshold}`;
    clearError(thresholdError);
    thresholdForm.elements.namedItem('threshold').value = product.lowStockThreshold;
    thresholdDialog.showModal();
  }

  function submitAdjust(event) {
    event.preventDefault();
    clearError(adjustError);

    const mode = adjustForm.elements.namedItem('mode').value;
    const quantity = adjustForm.elements.namedItem('quantity').value;
    const reason = adjustForm.elements.namedItem('reason').value.trim() || 'Manual adjustment';

    const result =
      mode === 'decrease'
        ? decreaseStock(activeProductId, quantity, reason)
        : increaseStock(activeProductId, quantity, reason);

    if (!result.ok) {
      showError(adjustError, result.error);
      return;
    }

    adjustDialog.close();
    showToast(mode === 'decrease' ? 'Stock decreased.' : 'Stock increased.');
  }

  function submitThreshold(event) {
    event.preventDefault();
    clearError(thresholdError);

    const threshold = thresholdForm.elements.namedItem('threshold').value;
    const result = updateLowStockThreshold(activeProductId, threshold);

    if (!result.ok) {
      showError(thresholdError, result.error);
      return;
    }

    thresholdDialog.close();
    showToast('Low-stock threshold updated.');
  }

  function handleAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const product = getProducts().find((item) => item.id === button.dataset.id);
    if (!product) return;

    if (button.dataset.action === 'adjust') openAdjust(product);
    if (button.dataset.action === 'threshold') openThreshold(product);
  }

  root.querySelector('[data-action="export-history"]').addEventListener('click', () => {
    const count = exportStockHistory();
    showToast(`Exported ${count} adjustment${count === 1 ? '' : 's'}.`);
  });

  window.addEventListener('stockflow:view-action', (event) => {
    if (root.hidden) return;
    if (event.detail?.action === 'export-csv') {
      const count = exportInventoryLevels();
      showToast(`Exported ${count} product${count === 1 ? '' : 's'}.`);
    }
  });

  searchInput.addEventListener('input', renderRows);
  sortSelect.addEventListener('change', renderRows);
  directionSelect.addEventListener('change', renderRows);

  statusPills.addEventListener('click', (event) => {
    const pill = event.target.closest('[data-status]');
    if (!pill) return;

    setActiveStatus(pill.dataset.status);
    renderRows();
  });

  rows.addEventListener('click', handleAction);
  empty.addEventListener('click', (event) => {
    const button = event.target.closest('[data-empty-action]');
    if (!button) return;

    if (button.dataset.emptyAction === 'clear-filters') {
      searchInput.value = '';
      setActiveStatus('All');
      renderRows();
    }
  });
  adjustForm.addEventListener('submit', submitAdjust);
  thresholdForm.addEventListener('submit', submitThreshold);

  subscribe(render);
  render();
}
