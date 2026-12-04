import { getState } from './state.js';
import { roundCurrency } from './utils.js';

function getActiveOrders() {
  return getState().orders.filter((order) => order.status !== 'Cancelled');
}

export function getTotalProducts() {
  return getState().products.length;
}

export function getTotalOrders() {
  return getState().orders.length;
}

export function getRevenue() {
  return roundCurrency(getActiveOrders().reduce((sum, order) => sum + order.total, 0));
}

export function getLowStockCount() {
  return getState().products.filter(
    (product) => product.stock > 0 && product.stock <= product.lowStockThreshold,
  ).length;
}

export function getRecentOrders(limit = 5) {
  return [...getState().orders]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

export function getTopSellingProducts(limit = 5) {
  const sold = new Map();

  for (const order of getActiveOrders()) {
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

  return [...sold.values()].sort((a, b) => b.quantity - a.quantity).slice(0, limit);
}

export function getAnalytics({ recentLimit = 5, topLimit = 5 } = {}) {
  const state = getState();
  const activeOrders = getActiveOrders();

  return {
    totalProducts: state.products.length,
    totalOrders: state.orders.length,
    revenue: roundCurrency(activeOrders.reduce((sum, order) => sum + order.total, 0)),
    lowStockCount: state.products.filter(
      (product) => product.stock > 0 && product.stock <= product.lowStockThreshold,
    ).length,
    outOfStockCount: state.products.filter((product) => product.stock === 0).length,
    totalItemsInStock: state.products.reduce((sum, product) => sum + product.stock, 0),
    pendingOrders: state.orders.filter((order) => order.status === 'Pending').length,
    recentOrders: getRecentOrders(recentLimit),
    topSellingProducts: getTopSellingProducts(topLimit),
  };
}
