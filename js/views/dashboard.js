import { subscribe } from '../state.js';
import { getLowStockProducts, getOutOfStockProducts } from '../inventoryService.js';
import { getAnalytics } from '../analytics.js';
import { escapeHtml, formatCurrency, formatDate } from '../utils.js';
import { renderEmpty } from '../renderState.js';
import { showToast } from '../toastAndModal.js';
import {
  exportActivityLog,
  exportOrderReport,
  exportProductCatalog,
  exportStockHistory,
} from '../csv.js';
import { openAddProductDialog, openNewOrderDialog } from '../quickActions.js';
import { openAlertsDialog } from '../alertsModal.js';

const ICONS = {
  products:
    '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
  orders:
    '<path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z"/><path d="M9 8h6"/><path d="M9 12h6"/>',
  revenue:
    '<path d="M12 2v20"/><path d="M17 6.5C16 5 14.4 4.5 12 4.5c-2.8 0-4.5 1.2-4.5 3s1.6 2.7 4.5 3.4c2.9.7 4.5 1.6 4.5 3.6s-1.7 3-4.5 3c-2.4 0-4-.5-5-2"/>',
  warning:
    '<path d="M10.3 4.2 2.7 17.5A1.8 1.8 0 0 0 4.3 20h15.4a1.8 1.8 0 0 0 1.6-2.5L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  arrow:
    '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  lock:
    '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};

function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function statusBadge(status) {
  const tone = {
    Pending: 'warning',
    Processing: 'neutral',
    Shipped: 'info',
    Completed: 'ok',
    Cancelled: 'danger',
  }[status] || 'neutral';
  return `<span class="badge badge-${tone}">${escapeHtml(status)}</span>`;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

function statCard({ label, value, hint, tone, name }) {
  return `
    <article class="stat-card">
      <div class="stat-card-top">
        <span class="stat-icon stat-icon-${tone}">${icon(name)}</span>
        <span class="stat-label">${escapeHtml(label)}</span>
      </div>
      <strong class="stat-value">${escapeHtml(value)}</strong>
      <span class="stat-hint">${escapeHtml(hint)}</span>
    </article>
  `;
}

function renderTopSellers(sellers) {
  if (!sellers.length) {
    return renderEmpty('No sales recorded yet.', 'Sales will be ranked here.', [
      { label: 'View orders', view: 'orders' },
    ]);
  }

  const max = Math.max(...sellers.map((seller) => seller.quantity), 1);
  return `
    <ol class="seller-list">
      ${sellers
        .map(
          (seller, index) => `
        <li class="seller-row">
          <span class="seller-rank">${String(index + 1).padStart(2, '0')}</span>
          <div class="seller-info">
            <div class="seller-topline">
              <strong>${escapeHtml(seller.name)}</strong>
              <span>${formatCurrency(seller.revenue)}</span>
            </div>
            <div class="seller-bar"><span style="width:${Math.round((seller.quantity / max) * 100)}%"></span></div>
            <span class="seller-qty">${seller.quantity} units sold</span>
          </div>
        </li>`,
        )
        .join('')}
    </ol>
  `;
}

function renderStockAlerts(lowStock, outOfStock, compact = false) {
  if (!lowStock.length && !outOfStock.length) {
    return renderEmpty('All products are healthy.', 'No stock alerts right now.', [
      { label: 'Manage products', view: 'products' },
    ]);
  }

  const rows = [
    ...outOfStock.map(
      (product) => `
      <li class="alert-row">
        <div>
          <strong>${escapeHtml(product.name)}</strong>
          <span class="muted">${escapeHtml(product.sku)}</span>
        </div>
        <span class="badge badge-danger">Out of stock</span>
      </li>`,
    ),
    ...lowStock.map(
      (product) => `
      <li class="alert-row">
        <div>
          <strong>${escapeHtml(product.name)}</strong>
          <span class="muted">${escapeHtml(product.sku)}</span>
        </div>
        <span class="badge badge-warning">${product.stock} left</span>
      </li>`,
    ),
  ];

  const limit = compact ? 3 : rows.length;
  return `<ul class="alert-list">${rows.slice(0, limit).join('')}</ul>`;
}

function renderRecentOrders(orders) {
  if (!orders.length) {
    return renderEmpty('No orders yet.', 'New orders will appear here.', [
      { label: 'Create order', view: 'orders', variant: 'primary' },
    ]);
  }

  return `
    <ul class="order-feed">
      ${orders
        .map(
          (order) => `
        <li class="order-feed-row">
          <span class="order-feed-icon">${icon('orders')}</span>
          <div class="order-feed-main">
            <strong>${escapeHtml(order.id)}</strong>
            <span class="muted">${escapeHtml(order.customerName)} &middot; ${escapeHtml(formatDate(order.createdAt))}</span>
          </div>
          <div class="order-feed-meta">
            ${statusBadge(order.status)}
            <strong>${formatCurrency(order.total)}</strong>
          </div>
        </li>`,
        )
        .join('')}
    </ul>
  `;
}

function exportDialog() {
  return `
    <dialog id="export-report-dialog" class="dialog">
      <header class="dialog-head">
        <div>
          <h2>Export report</h2>
          <p class="muted">Download CSV reports for your records.</p>
        </div>
        <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
      </header>
      <div class="dialog-body">
        <div class="export-grid">
          <button class="export-option" type="button" data-export="catalog">
            <span class="export-icon">${icon('products')}</span>
            <strong>Product catalog</strong>
            <span class="muted">Names, SKUs, categories, prices and stock.</span>
          </button>
          <button class="export-option" type="button" data-export="orders">
            <span class="export-icon">${icon('orders')}</span>
            <strong>Order report</strong>
            <span class="muted">Customer orders with item-level detail.</span>
          </button>
          <button class="export-option" type="button" data-export="history">
            <span class="export-icon">${icon('revenue')}</span>
            <strong>Stock history</strong>
            <span class="muted">Every adjustment with before and after stock.</span>
          </button>
          <button class="export-option" type="button" data-export="activity">
            <span class="export-icon">${icon('warning')}</span>
            <strong>Activity log</strong>
            <span class="muted">Product, inventory and order activity.</span>
          </button>
        </div>
      </div>
      <footer class="dialog-actions">
        <button class="btn btn-ghost" type="button" data-close>Close</button>
      </footer>
    </dialog>
  `;
}

export function mountDashboard(root) {
  if (!root) throw new Error('Dashboard root element not found.');

  const render = () => {
    const stats = getAnalytics({ recentLimit: 5, topLimit: 4 });
    const lowStock = getLowStockProducts();
    const outOfStock = getOutOfStockProducts();
    const attention = lowStock.length + outOfStock.length;

    root.innerHTML = `
      <section class="hero">
        <div class="hero-copy">
          <span class="hero-eyebrow">Operations overview</span>
          <h1>${greeting()}</h1>
          <p class="hero-sub">
            ${stats.totalProducts} products <span aria-hidden="true">•</span>
            ${stats.totalOrders} orders <span aria-hidden="true">•</span>
            ${attention} need attention
          </p>
          <div class="hero-actions">
            <button class="btn btn-primary" type="button" data-quick-action="new-order">New order</button>
            <button class="btn btn-secondary" type="button" data-quick-action="add-product">Add product</button>
            <button class="btn btn-hero-ghost" type="button" data-action="review-alerts">Review alerts</button>
          </div>
        </div>
        <div class="hero-visual" aria-hidden="true">
          <span class="hero-ring hero-ring-1"></span>
          <span class="hero-ring hero-ring-2"></span>
          <span class="hero-ring hero-ring-3"></span>
          <span class="hero-core">${icon('products')}</span>
        </div>
      </section>

      <div class="stat-grid">
        ${statCard({
          label: 'Total products',
          value: String(stats.totalProducts),
          hint: `${stats.totalItemsInStock} units in stock`,
          tone: 'blue',
          name: 'products',
        })}
        ${statCard({
          label: 'Total orders',
          value: String(stats.totalOrders),
          hint: `${stats.pendingOrders} pending`,
          tone: 'violet',
          name: 'orders',
        })}
        ${statCard({
          label: 'Total revenue',
          value: formatCurrency(stats.revenue),
          hint: 'Excludes cancelled orders',
          tone: 'green',
          name: 'revenue',
        })}
        ${statCard({
          label: 'Low / out of stock',
          value: String(attention),
          hint: `${stats.outOfStockCount} out of stock`,
          tone: 'orange',
          name: 'warning',
        })}
      </div>

      <div class="dashboard-grid">
        <section class="card panel">
          <div class="card-head">
            <div>
              <h2>Needs attention</h2>
              <p class="muted">Restock before it costs you a sale.</p>
            </div>
            <button class="text-link" type="button" data-view-target="inventory">View all</button>
          </div>
          ${renderStockAlerts(lowStock, outOfStock, true)}
        </section>

        <section class="card panel">
          <div class="card-head">
            <div>
              <h2>Top-selling products</h2>
              <p class="muted">Ranked by units sold.</p>
            </div>
            <button class="text-link" type="button" data-view-target="orders">Orders</button>
          </div>
          ${renderTopSellers(stats.topSellingProducts)}
        </section>

        <section class="card panel panel-wide">
          <div class="card-head">
            <div>
              <h2>Recent orders</h2>
              <p class="muted">Newest activity from your storefront.</p>
            </div>
            <button class="text-link" type="button" data-view-target="orders">View all</button>
          </div>
          ${renderRecentOrders(stats.recentOrders)}
        </section>

      </div>

      ${exportDialog()}
    `;

    root
      .querySelector('[data-quick-action="new-order"]')
      .addEventListener('click', openNewOrderDialog);
    root
      .querySelector('[data-quick-action="add-product"]')
      .addEventListener('click', openAddProductDialog);
    root
      .querySelector('[data-action="review-alerts"]')
      .addEventListener('click', openAlertsDialog);

    root.querySelectorAll('[data-export]').forEach((button) => {
      button.addEventListener('click', () => {
        const exporters = {
          catalog: exportProductCatalog,
          orders: exportOrderReport,
          history: exportStockHistory,
          activity: exportActivityLog,
        };
        const count = exporters[button.dataset.export]();
        root.querySelector('#export-report-dialog').close();
        showToast(`Exported ${count} row${count === 1 ? '' : 's'}.`);
      });
    });
  };

  window.addEventListener('stockflow:view-action', (event) => {
    if (root.hidden) return;
    if (event.detail?.action === 'export-report') {
      root.querySelector('#export-report-dialog')?.showModal();
    }
  });

  subscribe(render);
  render();
  return render;
}
