import { getProducts } from './state.js';
import { addProduct, listCategories } from './productService.js';
import { createOrder } from './orderService.js';
import { escapeHtml } from './utils.js';
import { showToast } from './toastAndModal.js';

let productDialog = null;
let orderDialog = null;
let orderHelpers = null;

function navigateTo(view) {
  window.dispatchEvent(new CustomEvent('stockflow:navigate', { detail: { view } }));
}

function productOptions() {
  return getProducts()
    .map(
      (product) =>
        `<option value="${product.id}">${escapeHtml(product.name)} (${escapeHtml(product.sku)}) - ${product.stock} in stock</option>`,
    )
    .join('');
}

function clearProductErrors(form) {
  form.querySelectorAll('[data-quick-error]').forEach((node) => {
    node.textContent = '';
  });
  const formError = form.querySelector('#quick-product-error');
  formError.textContent = '';
  formError.hidden = true;
}

function showProductErrors(form, result) {
  Object.entries(result.errors || {}).forEach(([name, message]) => {
    const node = form.querySelector(`[data-quick-error="${name}"]`);
    if (node) node.textContent = message;
  });

  const formError = form.querySelector('#quick-product-error');
  formError.textContent = result.error || 'Please fix the highlighted fields.';
  formError.hidden = false;
}

function createProductDialog() {
  const dialog = document.createElement('dialog');
  dialog.id = 'quick-product-dialog';
  dialog.className = 'dialog';
  dialog.innerHTML = `
    <form id="quick-product-form" method="dialog" novalidate>
      <header class="dialog-head">
        <div>
          <h2>Add product</h2>
          <p class="muted">Create a product, then continue in the catalog.</p>
        </div>
        <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
      </header>
      <div class="dialog-body">
        <p id="quick-product-error" class="form-error" hidden></p>
        <div class="form-grid">
          <div class="field span-2">
            <label for="quick-product-name">Name</label>
            <input id="quick-product-name" name="name" class="input" type="text" />
            <span class="field-error" data-quick-error="name"></span>
          </div>
          <div class="field">
            <label for="quick-product-sku">SKU</label>
            <input id="quick-product-sku" name="sku" class="input" type="text" />
            <span class="field-error" data-quick-error="sku"></span>
          </div>
          <div class="field">
            <label for="quick-product-category">Category</label>
            <input id="quick-product-category" name="category" class="input" type="text" list="quick-category-options" />
            <datalist id="quick-category-options"></datalist>
            <span class="field-error" data-quick-error="category"></span>
          </div>
          <div class="field">
            <label for="quick-product-price">Price</label>
            <input id="quick-product-price" name="price" class="input" type="number" min="0" step="0.01" />
            <span class="field-error" data-quick-error="price"></span>
          </div>
          <div class="field">
            <label for="quick-product-stock">Stock</label>
            <input id="quick-product-stock" name="stock" class="input" type="number" min="0" step="1" />
            <span class="field-error" data-quick-error="stock"></span>
          </div>
          <div class="field">
            <label for="quick-product-threshold">Low-stock threshold</label>
            <input id="quick-product-threshold" name="lowStockThreshold" class="input" type="number" min="0" step="1" />
            <span class="field-error" data-quick-error="lowStockThreshold"></span>
          </div>
        </div>
      </div>
      <footer class="dialog-actions">
        <button class="btn btn-ghost" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">Add product</button>
      </footer>
    </form>
  `;

  document.body.append(dialog);

  const form = dialog.querySelector('#quick-product-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearProductErrors(form);

    const result = addProduct({
      name: form.elements.namedItem('name').value,
      sku: form.elements.namedItem('sku').value,
      category: form.elements.namedItem('category').value,
      price: form.elements.namedItem('price').value,
      stock: form.elements.namedItem('stock').value,
      lowStockThreshold: form.elements.namedItem('lowStockThreshold').value,
    });

    if (!result.ok) {
      showProductErrors(form, result);
      return;
    }

    dialog.close();
    showToast('Product added.');
    navigateTo('products');
  });

  return dialog;
}

function createOrderDialog() {
  const dialog = document.createElement('dialog');
  dialog.id = 'quick-order-dialog';
  dialog.className = 'dialog';
  dialog.innerHTML = `
    <form id="quick-order-form" method="dialog" novalidate>
      <header class="dialog-head">
        <div>
          <h2>New order</h2>
          <p class="muted">Create an order, then continue in fulfillment.</p>
        </div>
        <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
      </header>
      <div class="dialog-body">
        <p id="quick-order-error" class="form-error" hidden></p>
        <div class="form-grid">
          <div class="field">
            <label for="quick-order-customer">Customer name</label>
            <input id="quick-order-customer" name="customerName" class="input" type="text" />
          </div>
          <div class="field">
            <label for="quick-order-email">Email (optional)</label>
            <input id="quick-order-email" name="customerEmail" class="input" type="email" />
          </div>
          <div class="field span-2">
            <label>Items</label>
            <div id="quick-order-items" class="order-items"></div>
            <button class="btn btn-ghost btn-sm" type="button" data-quick-add-item>Add item</button>
          </div>
        </div>
      </div>
      <footer class="dialog-actions">
        <button class="btn btn-ghost" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">Create order</button>
      </footer>
    </form>
  `;

  document.body.append(dialog);

  const form = dialog.querySelector('#quick-order-form');
  const itemsContainer = dialog.querySelector('#quick-order-items');
  const error = dialog.querySelector('#quick-order-error');

  function addItemRow() {
    const row = document.createElement('div');
    row.className = 'order-item';
    row.dataset.quickItem = '';
    row.innerHTML = `
      <select class="input" name="productId">${productOptions()}</select>
      <input class="input" type="number" name="quantity" min="1" step="1" value="1" />
      <button class="btn btn-danger btn-sm" type="button" data-quick-remove-item aria-label="Remove item">&times;</button>
    `;
    itemsContainer.append(row);
  }

  function resetErrors() {
    error.textContent = '';
    error.hidden = true;
  }

  dialog.querySelector('[data-quick-add-item]').addEventListener('click', addItemRow);

  itemsContainer.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quick-remove-item]');
    if (!button) return;
    if (itemsContainer.querySelectorAll('[data-quick-item]').length === 1) return;
    button.closest('[data-quick-item]').remove();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    resetErrors();

    const items = [...itemsContainer.querySelectorAll('[data-quick-item]')].map((row) => ({
      productId: row.querySelector('[name="productId"]').value,
      quantity: row.querySelector('[name="quantity"]').value,
    }));

    const result = createOrder({
      customerName: form.elements.namedItem('customerName').value,
      customerEmail: form.elements.namedItem('customerEmail').value,
      items,
    });

    if (!result.ok) {
      error.textContent = result.error;
      error.hidden = false;
      return;
    }

    dialog.close();
    showToast('Order created.');
    navigateTo('orders');
  });

  return { dialog, addItemRow, resetErrors };
}

export function openAddProductDialog() {
  productDialog ||= createProductDialog();
  const form = productDialog.querySelector('#quick-product-form');
  form.reset();
  clearProductErrors(form);

  const categories = productDialog.querySelector('#quick-category-options');
  categories.innerHTML = listCategories()
    .map((category) => `<option value="${escapeHtml(category)}"></option>`)
    .join('');

  productDialog.showModal();
  form.elements.namedItem('name').focus();
}

export function openNewOrderDialog() {
  if (!orderDialog) {
    const created = createOrderDialog();
    orderDialog = created.dialog;
    orderHelpers = created;
  }

  const form = orderDialog.querySelector('#quick-order-form');
  form.reset();
  orderHelpers.resetErrors();

  const itemsContainer = orderDialog.querySelector('#quick-order-items');
  itemsContainer.innerHTML = '';
  orderHelpers.addItemRow();

  orderDialog.showModal();
  form.elements.namedItem('customerName').focus();
}
