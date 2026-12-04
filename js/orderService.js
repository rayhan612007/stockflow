import { commit, getState } from './state.js';
import {
  logOrderCancelled,
  logOrderCreated,
  logOrderStatusChanged,
} from './activityService.js';
import { generateId, nowISO, roundCurrency } from './utils.js';

const STATUS_RANK = { Pending: 0, Processing: 1, Shipped: 2, Completed: 3 };

function failure(error) {
  return { ok: false, error };
}

function findOrder(state, id) {
  return state.orders.find((order) => order.id === id) || null;
}

function findProduct(state, id) {
  return state.products.find((product) => product.id === id) || null;
}

function addInventoryLog(state, productId, type, quantity, previousStock, newStock, reason) {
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

export function listOrders() {
  return getState().orders;
}

export function getOrder(id) {
  return findOrder(getState(), id);
}

export function getOrderDetails(id) {
  const order = findOrder(getState(), id);
  if (!order) return failure('Order not found.');
  return { ok: true, data: order };
}

export function searchOrders(term, orders = listOrders()) {
  const search = String(term || '').trim().toLowerCase();
  if (!search) return orders;

  return orders.filter((order) =>
    [order.id, order.customerName, order.customerEmail, order.status].some((value) =>
      String(value ?? '').toLowerCase().includes(search),
    ),
  );
}

export function filterByStatus(status, orders = listOrders()) {
  if (!status || status === 'All') return orders;
  return orders.filter((order) => order.status === status);
}

export function findOrders({ search = '', status = 'All' } = {}) {
  return filterByStatus(status, searchOrders(search));
}

export function createOrder({ customerName = '', customerEmail = '', items = [] } = {}) {
  const name = String(customerName).trim();
  if (!name) return failure('Customer name is required.');
  if (!Array.isArray(items) || items.length === 0) return failure('Add at least one item.');

  const state = getState();

  const quantities = new Map();
  for (const item of items) {
    const product = findProduct(state, item.productId);
    const quantity = Number(item.quantity);

    if (!product) return failure('Product not found.');
    if (!Number.isInteger(quantity) || quantity < 1) {
      return failure('Quantity must be a whole number of at least 1.');
    }

    quantities.set(product.id, (quantities.get(product.id) || 0) + quantity);
  }

  const lines = [];
  for (const [productId, quantity] of quantities) {
    const product = findProduct(state, productId);
    if (quantity > product.stock) {
      return failure(`Not enough stock for "${product.name}". Available: ${product.stock}.`);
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
    customerEmail: String(customerEmail).trim(),
    items: lines,
    total,
    status: 'Pending',
    stockRestored: false,
    createdAt: timestamp,
    updatedAt: timestamp,
    cancelledAt: null,
  };

  for (const line of lines) {
    const product = findProduct(state, line.productId);
    const previousStock = product.stock;

    product.stock -= line.quantity;
    product.updatedAt = timestamp;

    addInventoryLog(
      state,
      product.id,
      'order',
      -line.quantity,
      previousStock,
      product.stock,
      `Order ${order.id}`,
    );
  }

  state.orders.unshift(order);
  logOrderCreated(state, order);

  commit();
  return { ok: true, data: order };
}

export function updateOrderStatus(id, status) {
  const state = getState();
  const order = findOrder(state, id);

  if (!order) return failure('Order not found.');
  if (status === 'Cancelled') return cancelOrder(id);
  if (!(status in STATUS_RANK)) return failure(`Unknown order status "${status}".`);
  if (order.status === 'Cancelled') return failure('Cancelled orders cannot be updated.');
  if (order.status === status) return { ok: true, data: order };
  if (order.status === 'Completed' && status === 'Pending') {
    return failure('A Completed order cannot be moved back to Pending.');
  }
  if (order.status === 'Completed') return failure('A Completed order cannot change status.');
  if (STATUS_RANK[status] < STATUS_RANK[order.status]) {
    return failure('Orders can only move forward.');
  }

  order.status = status;
  order.updatedAt = nowISO();
  logOrderStatusChanged(state, order, status);

  commit();
  return { ok: true, data: order };
}

export function cancelOrder(id) {
  const state = getState();
  const order = findOrder(state, id);

  if (!order) return failure('Order not found.');
  if (order.status === 'Cancelled' || order.stockRestored) {
    return failure('This order has already been cancelled.');
  }

  const timestamp = nowISO();

  for (const line of order.items) {
    const product = findProduct(state, line.productId);
    if (!product) continue;

    const previousStock = product.stock;

    product.stock += line.quantity;
    product.updatedAt = timestamp;

    addInventoryLog(
      state,
      product.id,
      'cancel',
      line.quantity,
      previousStock,
      product.stock,
      `Order ${order.id} cancelled`,
    );
  }

  order.status = 'Cancelled';
  order.stockRestored = true;
  order.cancelledAt = timestamp;
  order.updatedAt = timestamp;
  logOrderCancelled(state, order);

  commit();
  return { ok: true, data: order };
}
