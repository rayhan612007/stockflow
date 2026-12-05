import { getActivities, subscribe } from '../state.js';
import { getLowStockProducts, getOutOfStockProducts } from '../inventoryService.js';
import { getAnalytics } from '../analytics.js';
import { escapeHtml, formatCurrency, formatDateTime } from '../utils.js';
import { renderEmpty } from '../renderState.js';

function statusClass(status) {
  return `status status-${String(status).toLowerCase()}`;
}

function statCard(label, value, hint) {
  return `
    <article class="stat-card">
      <span class="stat-label">${escapeHtml(label)}</span>
      <strong class="stat-value">${escapeHtml(value)}</strong>
      ${hint ? `<span class="stat-hint">${escapeHtml(hint)}</span>` : ''}
    </article>
  `;
}

function renderRecentOrders(orders) {
  if (!orders.length) {
    return renderEmpty('No orders yet.', 'New orders will appear here.', [
      { label: 'Create order', view: 'orders', variant: 'primary' },
    ]);
  }

  return `
    <ul class="list">
      ${orders
        .map(
          (order) => `
        <li class="list-row">
          <div>
            <strong>${escapeHtml(order.id)}</strong>
            <span class="muted">${escapeHtml(order.customerName)}</span>
          </div>
          <div class="list-meta">
            <span>${formatCurrency(order.total)}</span>
            <span class="${statusClass(order.status)}">${escapeHtml(order.status)}</span>
          </div>
        </li>`,
        )
        .join('')}
    </ul>
  `;
}

function renderTopSellers(sellers) {
  if (!sellers.length) {
    return renderEmpty('No sales recorded yet.', 'Sales will be ranked here.', [
      { label: 'View orders', view: 'orders' },
    ]);
  }

  return `
    <ol class="list ranked">
      ${sellers
        .map(
          (seller) => `
        <li class="list-row">
          <div>
            <strong>${escapeHtml(seller.name)}</strong>
            <span class="muted">${seller.quantity} sold</span>
          </div>
          <span>${formatCurrency(seller.revenue)}</span>
        </li>`,
        )
        .join('')}
    </ol>
  `;
}

function renderStockAlerts(lowStock, outOfStock) {
  if (!lowStock.length && !outOfStock.length) {
    return renderEmpty('All products are healthy.', 'No stock alerts right now.', [
      { label: 'Manage products', view: 'products' },
    ]);
  }

  const rows = [
    ...outOfStock.map(
      (product) => `
      <li class="list-row">
        <div>
          <strong>${escapeHtml(product.name)}</strong>
          <span class="muted">${escapeHtml(product.sku)}</span>
        </div>
        <span class="pill pill-danger">Out of stock</span>
      </li>`,
    ),
    ...lowStock.map(
      (product) => `
      <li class="list-row">
        <div>
          <strong>${escapeHtml(product.name)}</strong>
          <span class="muted">${escapeHtml(product.sku)}</span>
        </div>
        <span class="pill pill-warning">${product.stock} left (min ${product.lowStockThreshold})</span>
      </li>`,
    ),
  ].join('');

  return `<ul class="list">${rows}</ul>`;
}

function renderActivities(activities) {
  if (!activities.length) {
    return renderEmpty('No activity recorded yet.', 'Actions will be logged here.', [
      { label: 'View activity log', view: 'activity' },
    ]);
  }

  return `
    <ul class="timeline">
      ${activities
        .map(
          (activity) => `
        <li class="timeline-item">
          <p>${escapeHtml(activity.description)}</p>
          <time datetime="${escapeHtml(activity.timestamp)}">${escapeHtml(formatDateTime(activity.timestamp))}</time>
        </li>`,
        )
        .join('')}
    </ul>
  `;
}

export function mountDashboard(root) {
  if (!root) throw new Error('Dashboard root element not found.');

  const render = () => {
    const stats = getAnalytics();
    const lowStock = getLowStockProducts();
    const outOfStock = getOutOfStockProducts();
    const activities = getActivities(6);

    root.innerHTML = `
      <div class="section-heading">
        <div>
          <h1>Dashboard</h1>
          <p class="muted">Live overview computed from LocalStorage data.</p>
        </div>
        <span class="pill pill-ok">${stats.pendingOrders} pending</span>
      </div>

      <div class="stat-grid">
        ${statCard('Products', stats.totalProducts, `${stats.totalItemsInStock} units in stock`)}
        ${statCard('Orders', stats.totalOrders, `${stats.pendingOrders} pending`)}
        ${statCard('Revenue', formatCurrency(stats.revenue), 'Excludes cancelled orders')}
        ${statCard('Low stock', stats.lowStockCount, `${stats.outOfStockCount} out of stock`)}
      </div>

      <div class="panel-grid">
        <section class="card">
          <h2>Recent orders</h2>
          ${renderRecentOrders(stats.recentOrders)}
        </section>

        <section class="card">
          <h2>Top sellers</h2>
          ${renderTopSellers(stats.topSellingProducts)}
        </section>

        <section class="card">
          <h2>Stock alerts</h2>
          ${renderStockAlerts(lowStock, outOfStock)}
        </section>

        <section class="card">
          <h2>Activity log</h2>
          ${renderActivities(activities)}
        </section>
      </div>
    `;
  };

  subscribe(render);
  render();
  return render;
}
