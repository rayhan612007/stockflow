import { ORDER_STATUSES, getProducts, subscribe } from '../state.js';
import {
  cancelOrder,
  createOrder,
  findOrders,
  getOrder,
  listOrders,
  updateOrderStatus,
} from '../orderService.js';
import { escapeHtml, formatCurrency, formatDateTime } from '../utils.js';
import { confirmAction, showToast } from '../toastAndModal.js';
import { renderEmpty } from '../renderState.js';

const STATUS_BADGE = {
  Pending: 'badge-warning',
  Processing: 'badge-neutral',
  Shipped: 'badge-neutral',
  Completed: 'badge-ok',
  Cancelled: 'badge-danger',
};

function statusBadge(status) {
  return `<span class="badge ${STATUS_BADGE[status] || 'badge-neutral'}">${escapeHtml(status)}</span>`;
}

function itemCount(order) {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

function orderRow(order) {
  const count = itemCount(order);
  const canCancel = order.status !== 'Cancelled';

  return `
    <tr>
      <td>
        <div class="product-cell">
          <strong>${escapeHtml(order.id)}</strong>
          <span class="sku">${escapeHtml(order.customerName)}</span>
        </div>
      </td>
      <td>${count} item${count === 1 ? '' : 's'}</td>
      <td class="align-right">${formatCurrency(order.total)}</td>
      <td>${statusBadge(order.status)}</td>
      <td class="align-right">
        <div class="row-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-action="view" data-id="${order.id}">View</button>
          <button class="btn btn-danger btn-sm" type="button" data-action="cancel" data-id="${order.id}" ${canCancel ? '' : 'disabled'}>Cancel</button>
        </div>
      </td>
    </tr>
  `;
}

function detailItemRow(item) {
  return `
    <tr>
      <td>${escapeHtml(item.name)}</td>
      <td class="align-right">${item.quantity}</td>
      <td class="align-right">${formatCurrency(item.price)}</td>
      <td class="align-right">${formatCurrency(item.lineTotal)}</td>
    </tr>
  `;
}

export function mountOrders(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="section-heading">
      <div>
        <h1>Orders</h1>
        <p class="muted">Create orders, track fulfillment and manage cancellations.</p>
      </div>
      <button class="btn btn-primary" type="button" data-action="new-order">New order</button>
    </div>

    <div class="stat-grid">
      <article class="stat-card">
        <span class="stat-label">Total orders</span>
        <strong class="stat-value" id="ord-total">0</strong>
        <span class="stat-hint">All time</span>
      </article>
      <article class="stat-card">
        <span class="stat-label">Pending</span>
        <strong class="stat-value" id="ord-pending">0</strong>
        <span class="stat-hint">Awaiting processing</span>
      </article>
      <article class="stat-card">
        <span class="stat-label">Completed</span>
        <strong class="stat-value" id="ord-completed">0</strong>
        <span class="stat-hint">Fulfilled orders</span>
      </article>
      <article class="stat-card">
        <span class="stat-label">Cancelled</span>
        <strong class="stat-value" id="ord-cancelled">0</strong>
        <span class="stat-hint">Stock restored</span>
      </article>
    </div>

    <div class="toolbar">
      <div class="field grow">
        <label for="order-search">Search</label>
        <input id="order-search" class="input" type="search" placeholder="Search by order, customer or status..." autocomplete="off" />
      </div>
      <div class="field">
        <label for="order-status-filter">Status</label>
        <select id="order-status-filter" class="input">
          <option value="All">All</option>
          ${ORDER_STATUSES.map(
            (status) => `<option value="${status}">${status}</option>`,
          ).join('')}
        </select>
      </div>
    </div>

    <div class="card table-card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Items</th>
              <th class="align-right">Total</th>
              <th>Status</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="order-rows"></tbody>
        </table>
      </div>
      <div id="order-empty" hidden></div>
    </div>

    <dialog id="order-dialog" class="dialog">
      <form id="order-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2>New order</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="order-error" class="form-error" hidden></p>
          <div class="form-grid">
            <div class="field">
              <label for="order-customer">Customer name</label>
              <input id="order-customer" name="customerName" class="input" type="text" />
            </div>
            <div class="field">
              <label for="order-email">Email (optional)</label>
              <input id="order-email" name="customerEmail" class="input" type="email" />
            </div>
            <div class="field span-2">
              <label>Items</label>
              <div id="order-items" class="order-items"></div>
              <button class="btn btn-ghost btn-sm" type="button" data-action="add-item">Add item</button>
            </div>
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Create order</button>
        </footer>
      </form>
    </dialog>

    <dialog id="order-detail-dialog" class="dialog">
      <form id="order-detail-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2 id="detail-title">Order details</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <div id="detail-summary" class="order-summary"></div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th class="align-right">Qty</th>
                  <th class="align-right">Price</th>
                  <th class="align-right">Total</th>
                </tr>
              </thead>
              <tbody id="detail-items"></tbody>
            </table>
          </div>
          <p id="detail-error" class="form-error" hidden></p>
          <div class="form-grid">
            <div class="field">
              <label for="detail-status">Status</label>
              <select id="detail-status" class="input"></select>
            </div>
            <div class="field">
              <label>&nbsp;</label>
              <button class="btn btn-primary" type="button" data-action="update-status">Update status</button>
            </div>
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Close</button>
          <button class="btn btn-danger" type="button" data-action="cancel-order">Cancel order</button>
        </footer>
      </form>
    </dialog>
  `;

  const searchInput = root.querySelector('#order-search');
  const statusSelect = root.querySelector('#order-status-filter');
  const rows = root.querySelector('#order-rows');
  const empty = root.querySelector('#order-empty');

  const totalCount = root.querySelector('#ord-total');
  const pendingCount = root.querySelector('#ord-pending');
  const completedCount = root.querySelector('#ord-completed');
  const cancelledCount = root.querySelector('#ord-cancelled');

  const orderDialog = root.querySelector('#order-dialog');
  const orderForm = root.querySelector('#order-form');
  const orderError = root.querySelector('#order-error');
  const customerInput = root.querySelector('#order-customer');
  const emailInput = root.querySelector('#order-email');
  const itemsContainer = root.querySelector('#order-items');

  const detailDialog = root.querySelector('#order-detail-dialog');
  const detailTitle = root.querySelector('#detail-title');
  const detailSummary = root.querySelector('#detail-summary');
  const detailItems = root.querySelector('#detail-items');
  const detailError = root.querySelector('#detail-error');
  const detailStatus = root.querySelector('#detail-status');
  const updateStatusButton = root.querySelector('[data-action="update-status"]');
  const cancelOrderButton = root.querySelector('[data-action="cancel-order"]');

  let activeOrderId = null;

  function productOptions() {
    return getProducts()
      .map(
        (product) =>
          `<option value="${product.id}">${escapeHtml(product.name)} (${escapeHtml(product.sku)}) - ${product.stock} in stock</option>`,
      )
      .join('');
  }

  function addItemRow() {
    const row = document.createElement('div');
    row.className = 'order-item';
    row.dataset.item = '';
    row.innerHTML = `
      <select class="input" name="productId">${productOptions()}</select>
      <input class="input" type="number" name="quantity" min="1" step="1" value="1" />
      <button class="btn btn-danger btn-sm" type="button" data-action="remove-item" aria-label="Remove item">&times;</button>
    `;
    itemsContainer.append(row);
  }

  function collectItems() {
    return [...itemsContainer.querySelectorAll('[data-item]')].map((row) => ({
      productId: row.querySelector('[name="productId"]').value,
      quantity: row.querySelector('[name="quantity"]').value,
    }));
  }

  function renderStats() {
    const orders = listOrders();
    totalCount.textContent = orders.length;
    pendingCount.textContent = orders.filter((order) => order.status === 'Pending').length;
    completedCount.textContent = orders.filter((order) => order.status === 'Completed').length;
    cancelledCount.textContent = orders.filter((order) => order.status === 'Cancelled').length;
  }

  function renderRows() {
    const orders = findOrders({ search: searchInput.value, status: statusSelect.value });
    const hasOrders = listOrders().length > 0;

    rows.innerHTML = orders.map(orderRow).join('');
    empty.hidden = orders.length > 0;

    if (orders.length) {
      empty.innerHTML = '';
      return;
    }

    empty.innerHTML = hasOrders
      ? renderEmpty('No orders match your filters.', 'Try another search or status.', [
          { label: 'Clear filters', action: 'clear-filters' },
        ])
      : renderEmpty('No orders yet.', 'Create your first order to start tracking fulfillment.', [
          { label: 'Create order', action: 'new-order', variant: 'primary' },
        ]);
  }

  function render() {
    renderStats();
    renderRows();
  }

  function showError(node, message) {
    node.textContent = message;
    node.hidden = false;
  }

  function clearError(node) {
    node.textContent = '';
    node.hidden = true;
  }

  function openCreate() {
    orderForm.reset();
    clearError(orderError);
    itemsContainer.innerHTML = '';
    addItemRow();
    orderDialog.showModal();
    customerInput.focus();
  }

  function submitCreate(event) {
    event.preventDefault();
    clearError(orderError);

    const result = createOrder({
      customerName: customerInput.value,
      customerEmail: emailInput.value,
      items: collectItems(),
    });

    if (!result.ok) {
      showError(orderError, result.error);
      return;
    }

    orderDialog.close();
    showToast('Order created.');
  }

  function openDetails(order) {
    activeOrderId = order.id;
    detailTitle.textContent = `Order ${order.id}`;
    detailSummary.innerHTML = `
      <div class="product-cell">
        <strong>${escapeHtml(order.customerName)}</strong>
        <span class="sku">${escapeHtml(order.customerEmail || 'No email provided')}</span>
        <span class="sku">Placed ${escapeHtml(formatDateTime(order.createdAt))}</span>
      </div>
      <div class="list-meta">
        ${statusBadge(order.status)}
        <strong>${formatCurrency(order.total)}</strong>
      </div>
    `;
    detailItems.innerHTML = order.items.map(detailItemRow).join('');

    detailStatus.innerHTML = ORDER_STATUSES.filter((status) => status !== 'Cancelled')
      .map((status) => `<option value="${status}">${status}</option>`)
      .join('');
    detailStatus.value = order.status;

    const locked = order.status === 'Completed' || order.status === 'Cancelled';
    detailStatus.disabled = locked;
    updateStatusButton.disabled = locked;
    cancelOrderButton.disabled = order.status === 'Cancelled';

    clearError(detailError);
    detailDialog.showModal();
  }

  function submitStatus() {
    clearError(detailError);

    const result = updateOrderStatus(activeOrderId, detailStatus.value);
    if (!result.ok) {
      showError(detailError, result.error);
      return;
    }

    detailDialog.close();
    showToast('Order status updated.');
  }

  async function cancelActiveOrder() {
    const confirmed = await confirmAction({
      title: 'Cancel order',
      message: 'Cancel this order and restore its stock?',
      confirmLabel: 'Cancel order',
    });
    if (!confirmed) return;

    const result = cancelOrder(activeOrderId);
    if (!result.ok) {
      showError(detailError, result.error);
      return;
    }

    detailDialog.close();
    showToast('Order cancelled and stock restored.');
  }

  async function handleRowAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const order = getOrder(button.dataset.id);
    if (!order) return;

    if (button.dataset.action === 'view') {
      openDetails(order);
      return;
    }

    if (button.dataset.action === 'cancel') {
      const confirmed = await confirmAction({
        title: 'Cancel order',
        message: `Cancel order ${order.id} and restore its stock?`,
        confirmLabel: 'Cancel order',
      });
      if (!confirmed) return;

      const result = cancelOrder(order.id);
      showToast(result.ok ? 'Order cancelled.' : result.error, result.ok ? 'success' : 'error');
    }
  }

  root.querySelector('[data-action="new-order"]').addEventListener('click', openCreate);
  root.querySelector('[data-action="add-item"]').addEventListener('click', addItemRow);
  updateStatusButton.addEventListener('click', submitStatus);
  cancelOrderButton.addEventListener('click', cancelActiveOrder);

  itemsContainer.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="remove-item"]');
    if (!button) return;
    if (itemsContainer.querySelectorAll('[data-item]').length === 1) return;
    button.closest('[data-item]').remove();
  });

  searchInput.addEventListener('input', renderRows);
  statusSelect.addEventListener('change', renderRows);

  rows.addEventListener('click', handleRowAction);
  orderForm.addEventListener('submit', submitCreate);
  empty.addEventListener('click', (event) => {
    const button = event.target.closest('[data-empty-action]');
    if (!button) return;

    if (button.dataset.emptyAction === 'clear-filters') {
      searchInput.value = '';
      statusSelect.value = 'All';
      renderRows();
    }

    if (button.dataset.emptyAction === 'new-order') {
      openCreate();
    }
  });

  subscribe(render);
  render();
}
