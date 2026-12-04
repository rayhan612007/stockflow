import {
  loadState,
  resetDemo as resetDemoData,
  saveState,
} from './storage.js';
import { formatCurrency, generateId, nowISO, roundCurrency } from './utils.js';

export const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Completed', 'Cancelled'];

const STATUS_RANK = { Pending: 0, Processing: 1, Shipped: 2, Completed: 3 };

let state = loadState();
const subscribers = new Set();

export function subscribe(callback) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}

export function renderAll() {
  subscribers.forEach((callback) => callback());
}

function save() {
  saveState(state);
  renderAll();
}

function addActivity(type, action, description) {
  state.activities.unshift({
    id: generateId('act'),
    type,
    action,
    description,
    timestamp: nowISO(),
  });
}

function addInventoryLog(productId, type, quantity, previousStock, newStock, reason) {
  state.inventoryLogs.unshift({
    id: generateId('log'),
    productId,
    type,
    quantity,
    previousStock,
    newStock,
    reason,
    timestamp: nowISO(),
  });
}

function findProduct(id) {
  return state.products.find((product) => product.id === id);
}

function cleanProduct(data) {
  const name = String(data.name || '').trim();
  const sku = String(data.sku || '').trim().toUpperCase();
  const category = String(data.category || '').trim();
  const price = Number(data.price);
  const stock = Number(data.stock);
  const lowStockThreshold = Number(data.lowStockThreshold);

  if (!name || !sku || !category) throw new Error('Name, SKU and category are required.');
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be zero or more.');
  if (!Number.isInteger(stock) || stock < 0) throw new Error('Stock must be a whole number of zero or more.');
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    throw new Error('Low-stock threshold must be a whole number of zero or more.');
  }

  return { name, sku, category, price: roundCurrency(price), stock, lowStockThreshold };
}

function assertUniqueSku(sku, ignoreId = null) {
  const exists = state.products.some(
    (product) => product.id !== ignoreId && product.sku === sku,
  );
  if (exists) throw new Error(`SKU "${sku}" is already used by another product.`);
}

export function createProduct(data = {}) {
  const fields = cleanProduct(data);
  assertUniqueSku(fields.sku);

  const timestamp = nowISO();
  const product = {
    id: generateId('prd'),
    ...fields,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  state.products.unshift(product);
  if (product.stock > 0) {
    addInventoryLog(product.id, 'initial', product.stock, 0, product.stock, 'Initial stock');
  }
  addActivity('product', 'created', `Product "${product.name}" (${product.sku}) created.`);

  save();
  return product;
}

export function updateProduct(id, changes = {}) {
  const product = findProduct(id);
  if (!product) throw new Error('Product not found.');

  const fields = cleanProduct({ ...product, ...changes });
  assertUniqueSku(fields.sku, product.id);

  if (fields.stock !== product.stock) {
    addInventoryLog(
      product.id,
      'adjustment',
      fields.stock - product.stock,
      product.stock,
      fields.stock,
      'Product edited',
    );
  }

  Object.assign(product, fields, { updatedAt: nowISO() });
  addActivity('product', 'updated', `Product "${product.name}" updated.`);

  save();
  return product;
}

export function deleteProduct(id) {
  const index = state.products.findIndex((product) => product.id === id);
  if (index === -1) throw new Error('Product not found.');

  const [product] = state.products.splice(index, 1);
  addActivity('product', 'deleted', `Product "${product.name}" deleted.`);

  save();
  return product;
}

export function adjustStock(id, amount, reason = 'Manual adjustment') {
  const product = findProduct(id);
  if (!product) throw new Error('Product not found.');
  if (!Number.isInteger(amount) || amount === 0) {
    throw new Error('Stock adjustment must be a non-zero whole number.');
  }
  if (product.stock + amount < 0) {
    throw new Error(`Not enough stock for "${product.name}". Available: ${product.stock}.`);
  }

  const previousStock = product.stock;
  product.stock += amount;
  product.updatedAt = nowISO();

  addInventoryLog(
    product.id,
    amount > 0 ? 'increase' : 'decrease',
    amount,
    previousStock,
    product.stock,
    reason,
  );
  addActivity(
    'inventory',
    amount > 0 ? 'increase' : 'decrease',
    `Stock for "${product.name}" changed by ${amount} (${previousStock} -> ${product.stock}).`,
  );

  save();
  return product;
}

export function createOrder({ customerName = '', customerEmail = '', items = [] } = {}) {
  const name = customerName.trim();
  if (!name) throw new Error('Customer name is required.');
  if (!Array.isArray(items) || items.length === 0) throw new Error('Add at least one item.');

  const quantities = new Map();
  for (const item of items) {
    const product = findProduct(item.productId);
    const quantity = Number(item.quantity);
    if (!product) throw new Error('Product not found.');
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error('Quantity must be a whole number of at least 1.');
    }
    quantities.set(product.id, (quantities.get(product.id) || 0) + quantity);
  }

  const lines = [];
  for (const [productId, quantity] of quantities) {
    const product = findProduct(productId);
    if (quantity > product.stock) {
      throw new Error(`Not enough stock for "${product.name}". Available: ${product.stock}.`);
    }
    lines.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity,
      lineTotal: roundCurrency(product.price * quantity),
    });
  }

  const total = roundCurrency(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const timestamp = nowISO();
  const order = {
    id: generateId('ord'),
    customerName: name,
    customerEmail: customerEmail.trim(),
    items: lines,
    total,
    status: 'Pending',
    createdAt: timestamp,
    updatedAt: timestamp,
    cancelledAt: null,
  };

  for (const line of lines) {
    const product = findProduct(line.productId);
    const previousStock = product.stock;
    product.stock -= line.quantity;
    product.updatedAt = timestamp;
    addInventoryLog(
      product.id,
      'order',
      -line.quantity,
      previousStock,
      product.stock,
      `Order ${order.id}`,
    );
  }

  state.orders.unshift(order);
  addActivity(
    'order',
    'created',
    `Order ${order.id} placed by "${name}" for ${formatCurrency(total)}.`,
  );

  save();
  return order;
}

export function updateOrderStatus(id, status) {
  const order = state.orders.find((item) => item.id === id);
  if (!order) throw new Error('Order not found.');
  if (status === 'Cancelled') return cancelOrder(id);
  if (!(status in STATUS_RANK)) throw new Error(`Unknown order status "${status}".`);
  if (order.status === 'Cancelled') throw new Error('Cancelled orders cannot be updated.');
  if (order.status === 'Completed' || STATUS_RANK[status] <= STATUS_RANK[order.status]) {
    throw new Error('Orders can only move forward, and a Completed order cannot change.');
  }

  order.status = status;
  order.updatedAt = nowISO();
  addActivity('order', 'status', `Order ${order.id} is now ${status}.`);

  save();
  return order;
}

export function cancelOrder(id) {
  const order = state.orders.find((item) => item.id === id);
  if (!order) throw new Error('Order not found.');
  if (order.status === 'Cancelled') throw new Error('This order is already cancelled.');

  for (const line of order.items) {
    const product = findProduct(line.productId);
    if (!product) continue;

    const previousStock = product.stock;
    product.stock += line.quantity;
    product.updatedAt = nowISO();
    addInventoryLog(
      product.id,
      'cancel',
      line.quantity,
      previousStock,
      product.stock,
      `Order ${order.id} cancelled`,
    );
  }

  order.status = 'Cancelled';
  order.cancelledAt = nowISO();
  order.updatedAt = order.cancelledAt;
  addActivity('order', 'cancelled', `Order ${order.id} cancelled and stock restored.`);

  save();
  return order;
}

export function resetDemo() {
  state = resetDemoData();
  renderAll();
}

export function getProducts() {
  return state.products;
}

export function getOrders() {
  return state.orders;
}

export function getActivities(limit = null) {
  return limit ? state.activities.slice(0, limit) : state.activities;
}

export function getLowStockProducts() {
  return state.products.filter(
    (product) => product.stock > 0 && product.stock <= product.lowStockThreshold,
  );
}

export function getOutOfStockProducts() {
  return state.products.filter((product) => product.stock === 0);
}

export function getDashboardStats() {
  const activeOrders = state.orders.filter((order) => order.status !== 'Cancelled');

  const sold = new Map();
  for (const order of activeOrders) {
    for (const item of order.items) {
      const row = sold.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      row.quantity += item.quantity;
      row.revenue = roundCurrency(row.revenue + item.lineTotal);
      sold.set(item.productId, row);
    }
  }

  return {
    totalProducts: state.products.length,
    totalOrders: state.orders.length,
    totalRevenue: roundCurrency(activeOrders.reduce((sum, order) => sum + order.total, 0)),
    totalItemsInStock: state.products.reduce((sum, product) => sum + product.stock, 0),
    lowStockCount: getLowStockProducts().length,
    outOfStockCount: getOutOfStockProducts().length,
    pendingOrders: state.orders.filter((order) => order.status === 'Pending').length,
    topSellers: [...sold.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    recentOrders: [...state.orders]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5),
  };
}
