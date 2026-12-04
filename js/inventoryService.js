import { commit, getState } from './state.js';
import { logActivity } from './activityService.js';
import { generateId, nowISO } from './utils.js';

export const STOCK_STATUS = {
  IN_STOCK: 'in-stock',
  LOW_STOCK: 'low-stock',
  OUT_OF_STOCK: 'out-of-stock',
};

export function getStockStatus(product) {
  if (!product || product.stock <= 0) return STOCK_STATUS.OUT_OF_STOCK;
  if (product.stock <= product.lowStockThreshold) return STOCK_STATUS.LOW_STOCK;
  return STOCK_STATUS.IN_STOCK;
}

export function isLowStock(product) {
  return getStockStatus(product) === STOCK_STATUS.LOW_STOCK;
}

export function isOutOfStock(product) {
  return getStockStatus(product) === STOCK_STATUS.OUT_OF_STOCK;
}

export function getLowStockProducts() {
  return getState().products.filter(isLowStock);
}

export function getOutOfStockProducts() {
  return getState().products.filter(isOutOfStock);
}

function changeStock(productId, amount, type, reason) {
  const state = getState();
  const product = state.products.find((item) => item.id === productId);

  if (!product) return { ok: false, error: 'Product not found.' };
  if (!Number.isInteger(amount) || amount === 0) {
    return { ok: false, error: 'Quantity must be a non-zero whole number.' };
  }

  const newStock = product.stock + amount;
  if (newStock < 0) {
    return {
      ok: false,
      error: `Not enough stock for "${product.name}". Available: ${product.stock}.`,
    };
  }

  const timestamp = nowISO();
  const previousStock = product.stock;
  product.stock = newStock;
  product.updatedAt = timestamp;

  state.inventoryLogs.unshift({
    id: generateId('log'),
    productId: product.id,
    type,
    quantity: amount,
    previousStock,
    newStock,
    reason,
    timestamp,
  });

  logActivity(
    state,
    'inventory',
    type,
    `"${product.name}" stock ${type === 'increase' ? 'increased' : 'decreased'} by ${Math.abs(amount)} (${previousStock} -> ${newStock}).`,
  );

  commit();
  return { ok: true, data: product };
}

export function increaseStock(productId, quantity, reason = 'Manual increase') {
  return changeStock(productId, Math.abs(Number(quantity)), 'increase', reason);
}

export function decreaseStock(productId, quantity, reason = 'Manual decrease') {
  return changeStock(productId, -Math.abs(Number(quantity)), 'decrease', reason);
}

export function updateLowStockThreshold(productId, threshold) {
  const state = getState();
  const product = state.products.find((item) => item.id === productId);

  if (!product) return { ok: false, error: 'Product not found.' };

  const value = Number(threshold);
  if (!Number.isInteger(value) || value < 0) {
    return {
      ok: false,
      error: 'Low-stock threshold must be a whole number of zero or more.',
    };
  }

  const previous = product.lowStockThreshold;
  product.lowStockThreshold = value;
  product.updatedAt = nowISO();

  logActivity(
    state,
    'inventory',
    'threshold',
    `Low-stock threshold for "${product.name}" changed from ${previous} to ${value}.`,
  );

  commit();
  return { ok: true, data: product };
}
