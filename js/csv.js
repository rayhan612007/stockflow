import { getState, getInventoryLogs } from './state.js';
import { addProduct, listProducts } from './productService.js';
import { formatDate } from './utils.js';

function escapeCsv(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toCsv(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n');
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const source = String(text ?? '').replace(/^\uFEFF/, '');

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(value);
      value = '';
    } else if (char === '\n') {
      row.push(value);
      rows.push(row);
      row = [];
      value = '';
    } else if (char !== '\r') {
      value += char;
    }
  }

  if (value !== '' || row.length) {
    row.push(value);
    rows.push(row);
  }

  return rows;
}

function productSkuMap() {
  return new Map(getState().products.map((product) => [product.id, product.sku]));
}

export function exportProductCatalog() {
  const products = listProducts();
  const rows = products.map((product) => [
    product.name,
    product.sku,
    product.category,
    product.price,
    product.stock,
    product.lowStockThreshold,
  ]);

  downloadCsv(
    `stockflow-products-${dateStamp()}.csv`,
    toCsv(['name', 'sku', 'category', 'price', 'stock', 'threshold'], rows),
  );
  return products.length;
}

export function exportOrderReport() {
  const orders = getState().orders;
  const skus = productSkuMap();
  const rows = orders.flatMap((order) =>
    order.items.map((item) => [
      order.id,
      order.customerName,
      order.customerEmail,
      order.status,
      order.total,
      formatDate(order.createdAt),
      item.name,
      skus.get(item.productId) || '',
      item.quantity,
      item.price,
      item.lineTotal,
    ]),
  );

  downloadCsv(
    `stockflow-orders-${dateStamp()}.csv`,
    toCsv(
      [
        'order_id',
        'customer',
        'email',
        'status',
        'order_total',
        'order_date',
        'product',
        'sku',
        'quantity',
        'unit_price',
        'line_total',
      ],
      rows,
    ),
  );
  return rows.length;
}

export function exportInventoryLevels() {
  const products = listProducts();
  const rows = products.map((product) => [
    product.name,
    product.sku,
    product.category,
    product.stock,
    product.lowStockThreshold,
  ]);

  downloadCsv(
    `stockflow-inventory-${dateStamp()}.csv`,
    toCsv(['name', 'sku', 'category', 'stock', 'threshold'], rows),
  );
  return products.length;
}

export function exportStockHistory() {
  const products = new Map(listProducts().map((product) => [product.id, product]));
  const logs = getInventoryLogs();
  const rows = logs.map((log) => {
    const product = products.get(log.productId);
    return [
      formatDate(log.timestamp),
      product?.name || 'Deleted product',
      product?.sku || '',
      log.quantity,
      log.previousStock,
      log.newStock,
      log.type,
      log.reason,
    ];
  });

  downloadCsv(
    `stockflow-stock-history-${dateStamp()}.csv`,
    toCsv(
      ['date', 'product', 'sku', 'change', 'previous_stock', 'new_stock', 'type', 'reason'],
      rows,
    ),
  );
  return rows.length;
}

export function exportActivityLog() {
  const activities = getState().activities;
  const rows = activities.map((activity) => [
    formatDate(activity.timestamp),
    activity.type,
    activity.action,
    activity.description,
  ]);

  downloadCsv(
    `stockflow-activity-${dateStamp()}.csv`,
    toCsv(['date', 'type', 'action', 'description'], rows),
  );
  return activities.length;
}

export function downloadProductTemplate() {
  const csv = toCsv(
    ['name', 'sku', 'category', 'price', 'stock', 'threshold'],
    [['Aurora Wireless Headphones', 'AWH-101', 'Electronics', '129.99', '40', '10']],
  );
  downloadCsv('stockflow-product-template.csv', csv);
}

export function importProductsCsv(text) {
  const [headerRow = [], ...rows] = parseCsv(text);
  const headers = headerRow.map((header) => header.trim().toLowerCase());
  const indexOf = (...names) => headers.findIndex((header) => names.includes(header));

  const indexes = {
    name: indexOf('name', 'product', 'product name'),
    sku: indexOf('sku'),
    category: indexOf('category'),
    price: indexOf('price'),
    stock: indexOf('stock', 'quantity'),
    threshold: indexOf('threshold', 'lowstockthreshold', 'low_stock_threshold', 'low stock threshold'),
  };

  if (Object.values(indexes).some((index) => index === -1)) {
    return { ok: false, error: 'CSV is missing one or more required columns.' };
  }

  let imported = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    if (!row.some((cell) => String(cell).trim())) continue;

    const result = addProduct({
      name: row[indexes.name],
      sku: row[indexes.sku],
      category: row[indexes.category],
      price: row[indexes.price],
      stock: row[indexes.stock],
      lowStockThreshold: row[indexes.threshold],
    });

    if (result.ok) {
      imported += 1;
    } else if (/already used|already exists|duplicate/i.test(result.error)) {
      skipped += 1;
    } else {
      failed += 1;
    }
  }

  return { ok: true, imported, skipped, failed };
}
