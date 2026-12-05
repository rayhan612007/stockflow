import { getLowStockProducts, getOutOfStockProducts } from './inventoryService.js';
import { escapeHtml } from './utils.js';
import { renderEmpty } from './renderState.js';

let dialog = null;

function alertsContent(lowStock, outOfStock) {
  if (!lowStock.length && !outOfStock.length) {
    return renderEmpty('All products are healthy.', 'No stock alerts right now.');
  }

  const rows = [...outOfStock, ...lowStock]
    .map(
      (product) => `
      <tr>
        <td>
          <div class="product-cell">
            <strong>${escapeHtml(product.name)}</strong>
            <span class="sku">${escapeHtml(product.sku)}</span>
          </div>
        </td>
        <td class="align-right"><strong>${product.stock}</strong></td>
        <td>
          ${
            product.stock === 0
              ? '<span class="badge badge-danger">Out of stock</span>'
              : '<span class="badge badge-warning">Low stock</span>'
          }
        </td>
      </tr>`,
    )
    .join('');

  return `
    <div class="table-wrap">
      <table class="table table-compact">
        <thead>
          <tr>
            <th>Product</th>
            <th class="align-right">Stock</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function createDialog() {
  const element = document.createElement('dialog');
  element.id = 'stock-alerts-dialog';
  element.className = 'dialog';
  element.innerHTML = `
    <header class="dialog-head">
      <div>
        <h2>Stock alerts</h2>
        <p class="muted" id="stock-alerts-summary"></p>
      </div>
      <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
    </header>
    <div class="dialog-body" id="stock-alerts-body"></div>
    <footer class="dialog-actions">
      <button class="btn btn-ghost" type="button" data-close>Close</button>
      <button class="btn btn-primary" type="button" data-view-target="inventory">Open inventory</button>
    </footer>
  `;

  document.body.append(element);
  return element;
}

export function openAlertsDialog() {
  dialog ||= createDialog();

  const lowStock = getLowStockProducts();
  const outOfStock = getOutOfStockProducts();
  const total = lowStock.length + outOfStock.length;

  dialog.querySelector('#stock-alerts-summary').textContent =
    `${total} product${total === 1 ? '' : 's'} need${total === 1 ? 's' : ''} attention. Out-of-stock products are listed first.`;
  dialog.querySelector('#stock-alerts-body').innerHTML = alertsContent(lowStock, outOfStock);

  dialog.showModal();
}
