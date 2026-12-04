import { formatCurrency, roundCurrency } from './utils.js';

export const STORAGE_KEY = 'stockflow.state.v1';

function readSavedState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const data = JSON.parse(raw);
    return {
      products: Array.isArray(data.products) ? data.products : [],
      inventoryLogs: Array.isArray(data.inventoryLogs) ? data.inventoryLogs : [],
      orders: Array.isArray(data.orders) ? data.orders : [],
      activities: Array.isArray(data.activities) ? data.activities : [],
    };
  } catch (error) {
    console.warn('[StockFlow] Saved data was not valid JSON. Loading demo data.', error);
    return null;
  }
}

export function createSeedData() {
  const now = Date.now();
  const daysAgo = (days) => new Date(now - days * 86400000).toISOString();
  const minutesAgo = (minutes) => new Date(now - minutes * 60000).toISOString();

  const products = [
    {
      id: 'prd_awh001',
      name: 'Aurora Wireless Headphones',
      sku: 'AWH-001',
      category: 'Electronics',
      price: 129.99,
      stock: 42,
      lowStockThreshold: 10,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
    {
      id: 'prd_nbk002',
      name: 'Nimbus Mechanical Keyboard',
      sku: 'NBK-002',
      category: 'Electronics',
      price: 89.5,
      stock: 28,
      lowStockThreshold: 8,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
    {
      id: 'prd_tcm003',
      name: 'Terra Ceramic Mug',
      sku: 'TCM-003',
      category: 'Home & Kitchen',
      price: 18.75,
      stock: 6,
      lowStockThreshold: 12,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
    {
      id: 'prd_sls004',
      name: 'Solstice Linen Shirt',
      sku: 'SLS-004',
      category: 'Apparel',
      price: 54,
      stock: 0,
      lowStockThreshold: 5,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
    {
      id: 'prd_edl005',
      name: 'Ember Desk Lamp',
      sku: 'EDL-005',
      category: 'Home & Kitchen',
      price: 39.99,
      stock: 64,
      lowStockThreshold: 15,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
    {
      id: 'prd_pxn007',
      name: 'Pixel Notebook',
      sku: 'PXN-007',
      category: 'Stationery',
      price: 12.5,
      stock: 120,
      lowStockThreshold: 20,
      createdAt: daysAgo(7),
      updatedAt: minutesAgo(360),
    },
  ];

  const findProduct = (id) => products.find((item) => item.id === id);

  const makeItem = (productId, quantity) => {
    const item = findProduct(productId);
    return {
      productId,
      name: item.name,
      price: item.price,
      quantity,
      lineTotal: roundCurrency(item.price * quantity),
    };
  };

  const makeOrder = (id, customerName, customerEmail, items, status, minutes) => {
    const total = roundCurrency(items.reduce((sum, item) => sum + item.lineTotal, 0));
    const timestamp = minutesAgo(minutes);
    return {
      id,
      customerName,
      customerEmail,
      items,
      total,
      status,
      createdAt: timestamp,
      updatedAt: timestamp,
      cancelledAt: null,
    };
  };

  const orders = [
    makeOrder(
      'ord_seed1001',
      'Aarav Mehta',
      'aarav@example.com',
      [makeItem('prd_awh001', 2), makeItem('prd_pxn007', 3)],
      'Completed',
      60 * 22,
    ),
    makeOrder(
      'ord_seed1002',
      'Sofia Rossi',
      'sofia@example.com',
      [makeItem('prd_nbk002', 1)],
      'Shipped',
      60 * 5,
    ),
    makeOrder(
      'ord_seed1003',
      'Daniel Kim',
      'daniel@example.com',
      [makeItem('prd_edl005', 2), makeItem('prd_tcm003', 4)],
      'Pending',
      45,
    ),
  ];

  const inventoryLogs = products.map((item, index) => ({
    id: `log_seed_${index + 1}`,
    productId: item.id,
    type: 'initial',
    quantity: item.stock,
    previousStock: 0,
    newStock: item.stock,
    reason: 'Initial stock (demo data)',
    timestamp: daysAgo(7),
  }));

  const activities = [
    {
      id: 'act_seed_init',
      type: 'system',
      action: 'seeded',
      description: `Demo data loaded with ${products.length} products and ${orders.length} orders.`,
      timestamp: daysAgo(7),
    },
    ...orders.map((order, index) => ({
      id: `act_seed_order_${index + 1}`,
      type: 'order',
      action: 'created',
      description: `Order ${order.id} placed by "${order.customerName}" for ${formatCurrency(order.total)}.`,
      timestamp: order.createdAt,
    })),
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return { products, inventoryLogs, orders, activities };
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('[StockFlow] Unable to save to LocalStorage.', error);
  }
}

export function loadState() {
  const saved = readSavedState();
  if (saved) return saved;

  const seed = createSeedData();
  saveState(seed);
  return seed;
}

export function resetDemo() {
  const seed = createSeedData();
  saveState(seed);
  return seed;
}
