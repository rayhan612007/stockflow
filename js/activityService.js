import { formatCurrency, generateId, nowISO } from './utils.js';

export function createActivity(type, action, description) {
  return {
    id: generateId('act'),
    type,
    action,
    description,
    timestamp: nowISO(),
  };
}

export function logActivity(state, type, action, description) {
  state.activities.unshift(createActivity(type, action, description));
}

export function logProductCreated(state, product) {
  logActivity(state, 'product', 'created', `Product "${product.name}" (${product.sku}) created.`);
}

export function logProductUpdated(state, product) {
  logActivity(state, 'product', 'updated', `Product "${product.name}" updated.`);
}

export function logProductDeleted(state, product) {
  logActivity(state, 'product', 'deleted', `Product "${product.name}" deleted.`);
}

export function logInventoryAdjustment(state, product, previousStock, newStock, action) {
  const difference = newStock - previousStock;
  const direction = difference >= 0 ? 'increased' : 'decreased';

  logActivity(
    state,
    'inventory',
    action,
    `"${product.name}" stock ${direction} by ${Math.abs(difference)} (${previousStock} -> ${newStock}).`,
  );
}

export function logOrderCreated(state, order) {
  logActivity(
    state,
    'order',
    'created',
    `Order ${order.id} placed by "${order.customerName}" for ${formatCurrency(order.total)}.`,
  );
}

export function logOrderStatusChanged(state, order, status) {
  logActivity(state, 'order', 'status', `Order ${order.id} is now ${status}.`);
}

export function logOrderCancelled(state, order) {
  logActivity(state, 'order', 'cancelled', `Order ${order.id} cancelled and stock restored.`);
}
