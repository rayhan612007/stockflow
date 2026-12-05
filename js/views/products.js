import {
  addProduct,
  editProduct,
  findProducts,
  getProduct,
  listCategories,
  listProducts,
  removeProduct,
} from '../productService.js';
import { decreaseStock, increaseStock } from '../inventoryService.js';
import { subscribe } from '../state.js';
import { escapeHtml, formatCurrency } from '../utils.js';
import { confirmAction, showToast } from '../toastAndModal.js';
import { renderEmpty } from '../renderState.js';
import {
  downloadProductTemplate,
  exportProductCatalog,
  importProductsCsv,
} from '../csv.js';

function stockBadge(product) {
  if (product.stock === 0) {
    return '<span class="badge badge-danger">Out of stock</span>';
  }
  if (product.stock <= product.lowStockThreshold) {
    return `<span class="badge badge-warning">Low &middot; ${product.stock}</span>`;
  }
  return `<span class="badge badge-ok">In stock &middot; ${product.stock}</span>`;
}

function productRow(product) {
  return `
    <tr>
      <td>
        <div class="product-cell">
          <strong>${escapeHtml(product.name)}</strong>
          <span class="sku">${escapeHtml(product.sku)}</span>
        </div>
      </td>
      <td><span class="badge badge-neutral">${escapeHtml(product.category)}</span></td>
      <td class="align-right">${formatCurrency(product.price)}</td>
      <td>${stockBadge(product)}</td>
      <td class="align-right">${product.lowStockThreshold}</td>
      <td class="align-right">
        <div class="row-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-action="edit" data-id="${product.id}">Edit</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="adjust" data-id="${product.id}">Adjust</button>
          <button class="btn btn-danger btn-sm" type="button" data-action="delete" data-id="${product.id}">Delete</button>
        </div>
      </td>
    </tr>
  `;
}

export function mountProducts(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="toolbar">
      <div class="field grow">
        <label for="product-search">Search</label>
        <input id="product-search" class="input" type="search" placeholder="Search by name or SKU..." autocomplete="off" />
      </div>
      <div class="field">
        <label for="product-category">Category</label>
        <select id="product-category" class="input"></select>
      </div>
      <div class="field">
        <label for="product-sort">Sort by</label>
        <select id="product-sort" class="input">
          <option value="name">Name</option>
          <option value="price">Price</option>
          <option value="stock">Stock</option>
        </select>
      </div>
      <div class="field">
        <label for="product-direction">Order</label>
        <select id="product-direction" class="input">
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </div>
    </div>

    <div class="card table-card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th class="align-right">Price</th>
              <th>Stock</th>
              <th class="align-right">Threshold</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="product-rows"></tbody>
        </table>
      </div>
      <div id="product-empty" hidden></div>
    </div>

    <dialog id="product-dialog" class="dialog">
      <form id="product-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2 id="dialog-title">Add product</h2>
          <button class="icon-btn" type="button" data-action="close" aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="form-error" class="form-error" hidden></p>
          <div class="form-grid">
            <div class="field span-2">
              <label for="f-name">Name</label>
              <input id="f-name" name="name" class="input" type="text" />
              <span class="field-error" data-error="name"></span>
            </div>
            <div class="field">
              <label for="f-sku">SKU</label>
              <input id="f-sku" name="sku" class="input" type="text" />
              <span class="field-error" data-error="sku"></span>
            </div>
            <div class="field">
              <label for="f-category">Category</label>
              <input id="f-category" name="category" class="input" type="text" list="category-options" />
              <datalist id="category-options"></datalist>
              <span class="field-error" data-error="category"></span>
            </div>
            <div class="field">
              <label for="f-price">Price</label>
              <input id="f-price" name="price" class="input" type="number" min="0" step="0.01" />
              <span class="field-error" data-error="price"></span>
            </div>
            <div class="field">
              <label for="f-stock">Stock</label>
              <input id="f-stock" name="stock" class="input" type="number" min="0" step="1" />
              <span class="field-error" data-error="stock"></span>
            </div>
            <div class="field">
              <label for="f-threshold">Low-stock threshold</label>
              <input id="f-threshold" name="lowStockThreshold" class="input" type="number" min="0" step="1" />
              <span class="field-error" data-error="lowStockThreshold"></span>
            </div>
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-action="close">Cancel</button>
          <button class="btn btn-primary" type="submit">Save product</button>
        </footer>
      </form>
    </dialog>

    <dialog id="import-dialog" class="dialog">
      <form id="import-form" method="dialog" novalidate>
        <header class="dialog-head">
          <div>
            <h2>Import products from CSV</h2>
            <p class="muted">Required columns: name, sku, category, price, stock, threshold.</p>
          </div>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="import-error" class="form-error" hidden></p>
          <label class="file-drop" for="import-file">
            <strong>Choose a CSV file</strong>
            <span class="muted">Existing SKUs are skipped automatically.</span>
            <input id="import-file" name="file" type="file" accept=".csv,text/csv" />
          </label>
          <button class="text-link" type="button" data-action="download-template">Download template</button>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Import products</button>
        </footer>
      </form>
    </dialog>

    <dialog id="product-adjust-dialog" class="dialog">
      <form id="product-adjust-form" method="dialog" novalidate>
        <header class="dialog-head">
          <h2>Adjust stock</h2>
          <button class="icon-btn" type="button" data-close aria-label="Close">&times;</button>
        </header>
        <div class="dialog-body">
          <p id="product-adjust-product" class="muted"></p>
          <p id="product-adjust-error" class="form-error" hidden></p>
          <div class="form-grid">
            <div class="field">
              <label for="product-adjust-mode">Action</label>
              <select id="product-adjust-mode" name="mode" class="input">
                <option value="increase">Increase</option>
                <option value="decrease">Decrease</option>
              </select>
            </div>
            <div class="field">
              <label for="product-adjust-quantity">Quantity</label>
              <input id="product-adjust-quantity" name="quantity" class="input" type="number" min="1" step="1" value="1" />
            </div>
            <div class="field span-2">
              <label for="product-adjust-reason">Reason</label>
              <input id="product-adjust-reason" name="reason" class="input" type="text" placeholder="e.g. Supplier delivery" />
            </div>
          </div>
        </div>
        <footer class="dialog-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Save adjustment</button>
        </footer>
      </form>
    </dialog>
  `;

  const searchInput = root.querySelector('#product-search');
  const categorySelect = root.querySelector('#product-category');
  const sortSelect = root.querySelector('#product-sort');
  const directionSelect = root.querySelector('#product-direction');
  const rows = root.querySelector('#product-rows');
  const empty = root.querySelector('#product-empty');
  const dialog = root.querySelector('#product-dialog');
  const form = root.querySelector('#product-form');
  const formError = root.querySelector('#form-error');
  const dialogTitle = root.querySelector('#dialog-title');
  const categoryOptions = root.querySelector('#category-options');

  const importDialog = root.querySelector('#import-dialog');
  const importForm = root.querySelector('#import-form');
  const importError = root.querySelector('#import-error');
  const importFile = root.querySelector('#import-file');

  const adjustDialog = root.querySelector('#product-adjust-dialog');
  const adjustForm = root.querySelector('#product-adjust-form');
  const adjustProduct = root.querySelector('#product-adjust-product');
  const adjustError = root.querySelector('#product-adjust-error');

  let editingId = null;
  let adjustingId = null;

  const field = (name) => form.elements.namedItem(name);

  function currentFilters() {
    return {
      search: searchInput.value,
      category: categorySelect.value,
      sortBy: sortSelect.value,
      direction: directionSelect.value,
    };
  }

  function renderCategories() {
    const categories = listCategories();
    const current = categorySelect.value || 'All';

    categorySelect.innerHTML = ['All', ...categories]
      .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
      .join('');
    categorySelect.value =
      current === 'All' || categories.includes(current) ? current : 'All';

    categoryOptions.innerHTML = categories
      .map((category) => `<option value="${escapeHtml(category)}"></option>`)
      .join('');
  }

  function renderRows() {
    const products = findProducts(currentFilters());
    const hasProducts = listProducts().length > 0;

    rows.innerHTML = products.map(productRow).join('');
    empty.hidden = products.length > 0;

    if (products.length) {
      empty.innerHTML = '';
      return;
    }

    empty.innerHTML = hasProducts
      ? renderEmpty('No products match your filters.', 'Try a different search or category.', [
          { label: 'Clear filters', action: 'clear-filters' },
        ])
      : renderEmpty('No products yet.', 'Add your first product to start managing inventory.', [
          { label: 'Add product', action: 'add', variant: 'primary' },
        ]);
  }

  function clearErrors() {
    formError.hidden = true;
    formError.textContent = '';
    form.querySelectorAll('[data-error]').forEach((node) => {
      node.textContent = '';
    });
  }

  function showErrors(result) {
    Object.entries(result.errors || {}).forEach(([name, message]) => {
      const node = form.querySelector(`[data-error="${name}"]`);
      if (node) node.textContent = message;
    });
    formError.textContent = result.error || 'Please fix the highlighted fields.';
    formError.hidden = false;
  }

  function openDialog(product = null) {
    editingId = product ? product.id : null;
    dialogTitle.textContent = product ? 'Edit product' : 'Add product';
    form.reset();
    clearErrors();

    if (product) {
      field('name').value = product.name;
      field('sku').value = product.sku;
      field('category').value = product.category;
      field('price').value = product.price;
      field('stock').value = product.stock;
      field('lowStockThreshold').value = product.lowStockThreshold;
    }

    dialog.showModal();
    field('name').focus();
  }

  function submitForm(event) {
    event.preventDefault();
    clearErrors();

    const input = {
      name: field('name').value,
      sku: field('sku').value,
      category: field('category').value,
      price: field('price').value,
      stock: field('stock').value,
      lowStockThreshold: field('lowStockThreshold').value,
    };

    const result = editingId ? editProduct(editingId, input) : addProduct(input);
    if (!result.ok) {
      showErrors(result);
      return;
    }

    dialog.close();
    showToast(editingId ? 'Product updated.' : 'Product added.');
  }

  function openAdjust(product) {
    adjustingId = product.id;
    adjustProduct.textContent = `${product.name} - ${product.stock} in stock`;
    adjustForm.reset();
    adjustError.hidden = true;
    adjustError.textContent = '';
    adjustDialog.showModal();
  }

  function submitAdjust(event) {
    event.preventDefault();
    adjustError.hidden = true;
    adjustError.textContent = '';

    const mode = adjustForm.elements.namedItem('mode').value;
    const quantity = adjustForm.elements.namedItem('quantity').value;
    const reason =
      adjustForm.elements.namedItem('reason').value.trim() || 'Manual adjustment';

    const result =
      mode === 'decrease'
        ? decreaseStock(adjustingId, quantity, reason)
        : increaseStock(adjustingId, quantity, reason);

    if (!result.ok) {
      adjustError.textContent = result.error;
      adjustError.hidden = false;
      return;
    }

    adjustDialog.close();
    showToast(mode === 'decrease' ? 'Stock decreased.' : 'Stock increased.');
  }

  async function submitImport(event) {
    event.preventDefault();
    importError.hidden = true;
    importError.textContent = '';

    const file = importFile.files?.[0];
    if (!file) {
      importError.textContent = 'Choose a CSV file to import.';
      importError.hidden = false;
      return;
    }

    const result = importProductsCsv(await file.text());
    if (!result.ok) {
      importError.textContent = result.error;
      importError.hidden = false;
      return;
    }

    importDialog.close();
    const skipped = result.skipped ? `, ${result.skipped} skipped` : '';
    const failed = result.failed ? `, ${result.failed} failed` : '';
    showToast(`Imported ${result.imported} product${result.imported === 1 ? '' : 's'}${skipped}${failed}.`);
  }

  async function handleRowAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const product = getProduct(button.dataset.id);
    if (!product) return;

    if (button.dataset.action === 'edit') {
      openDialog(product);
      return;
    }

    if (button.dataset.action === 'adjust') {
      openAdjust(product);
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmAction({
        title: 'Delete product',
        message: `Delete "${product.name}"? This cannot be undone.`,
        confirmLabel: 'Delete product',
      });
      if (!confirmed) return;

      const result = removeProduct(product.id);
      showToast(result.ok ? 'Product deleted.' : result.error, result.ok ? 'success' : 'error');
    }
  }

  root
    .querySelector('[data-action="download-template"]')
    .addEventListener('click', downloadProductTemplate);

  [searchInput, categorySelect, sortSelect, directionSelect].forEach((control) => {
    control.addEventListener('input', renderRows);
    control.addEventListener('change', renderRows);
  });

  form.addEventListener('submit', submitForm);
  importForm.addEventListener('submit', submitImport);
  adjustForm.addEventListener('submit', submitAdjust);
  rows.addEventListener('click', handleRowAction);
  empty.addEventListener('click', (event) => {
    const button = event.target.closest('[data-empty-action]');
    if (!button) return;

    if (button.dataset.emptyAction === 'clear-filters') {
      searchInput.value = '';
      categorySelect.value = 'All';
      renderRows();
    }

    if (button.dataset.emptyAction === 'add') {
      openDialog();
    }
  });

  window.addEventListener('stockflow:view-action', (event) => {
    if (root.hidden) return;
    const action = event.detail?.action;
    if (action === 'add-product') {
      openDialog();
      return;
    }
    if (action === 'import-csv') {
      importForm.reset();
      importError.hidden = true;
      importDialog.showModal();
      return;
    }
    if (action === 'export-csv') {
      const count = exportProductCatalog();
      showToast(`Exported ${count} product${count === 1 ? '' : 's'}.`);
    }
  });

  subscribe(() => {
    renderCategories();
    renderRows();
  });

  renderCategories();
  renderRows();
}
