# AI Usage Documentation — StockFlow

## Meaningful Prompts Used
1. Project Architecture & LocalStorage State Engine
>"Design a modular ES6 (<script type="module">) folder structure for StockFlow—an Inventory and Order Management System built with HTML5, CSS3, Vanilla JS, and LocalStorage. Define the data schemas for products, inventoryLogs, orders, and activities, and write storage.js and state.js with safe JSON parsing, default seed data, a reset-demo helper, and a renderAll() subscriber pattern."

2. Product Management & Validation Service
> "Write validators.js and productService.js in ES6 modules for StockFlow. Each product has id, name, sku, category, price, stock, and lowStockThreshold. Include validation (unique SKU, non-negative numbers, required fields), add/edit/delete operations returning { ok, data/error }, search by name/SKU, category filtering, and sorting by price or stock."

3. Inventory Management & Stock Adjustment History
> "Create inventoryService.js using ES6 modules to handle stock increases/decreases, low-stock threshold updates, and low-stock vs. out-of-stock status checks. Enforce that stock can never become negative, record every change in inventoryLogs with before/after values and timestamps, and log actions to activityService.js."

4. Order Management & Strict Business Rules
> "Implement orderService.js in ES6 modules to create orders, inspect order details, search/filter orders, update status, and cancel orders. Enforce these rules strictly: (1) reduce stock on order creation, (2) block orders with insufficient stock without partial stock mutation, (3) restore stock on cancellation, (4) prevent duplicate stock restoration on repeated cancellation (stockRestored flag), and (5) block moving a Completed order back to Pending."

5. Activity Log & Dynamic Dashboard Analytics
> "Write activityService.js and analytics.js in ES6 modules. activityService should record product updates, inventory adjustments, order creation, status changes, and cancellations with descriptions and timestamps. analytics.js should dynamically compute total products, total orders, revenue (excluding cancelled orders), low-stock count, recent orders, and top-selling products by quantity sold."

6. Responsive UI, Modals, Toasts & States
> "Build the UI layer (toastAndModal.js and render*.js modules) plus responsive CSS3 styles for desktop, tablet, and mobile. Include loading and empty states, success/error toast notifications, confirmation modals before deleting products or cancelling orders, and event delegation in app.js."

---

## Examples of AI-Generated Code Used

### 1. Order Status Progression & Cancellation Guard (`js/orderService.js`)
AI helped scaffold the service-layer pattern where every operation validates business rules first and returns a predictable `{ ok, data | error }` result instead of throwing inside view event handlers:

```js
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
```

### 2. Dynamic Revenue & Top-Selling Products (`js/analytics.js`)
AI generated the baseline aggregation helpers for filtering out cancelled orders before calculating revenue and unit totals:

```js
function getActiveOrders() {
  return getState().orders.filter((order) => order.status !== 'Cancelled');
}

export function getRevenue() {
  return roundCurrency(getActiveOrders().reduce((sum, order) => sum + order.total, 0));
}
```

---

## Modifications Made to AI-Generated Code

1. **Consistent HTML Escaping (`js/utils.js`, view files):** The first UI drafts interpolated product names, SKUs, customer names, and activity descriptions directly into template strings. I wrapped every user-entered or stored string with `escapeHtml()` before rendering into `innerHTML` to prevent broken markup or XSS.
2. **Navbar & Mobile Drawer Consolidation (`index.html`, `js/app.js`, `css/styles.css`):** Early generated layouts placed separate `.section-heading` headers inside every view plus a duplicate mobile header inside `.sidebar`. I moved view titles, subtitles, and contextual action buttons (`Import CSV`, `Export CSV`, `Add product`, `New order`, `Export report`) into a single sticky `.topbar` controlled by `VIEW_META` and `stockflow:view-action` events, and turned `.sidebar` directly into the slide-out drawer on screens `<= 860px`.
3. **Currency & Integer Safety (`js/utils.js`, `js/validators.js`):** Added `roundCurrency()` around order line totals and revenue sums to avoid floating-point drift (e.g. `19.99 * 3`), and enforced `Number.isInteger()` checks for stock quantities and low-stock thresholds.
4. **CSV Quote & Duplicate SKU Handling (`js/csv.js`):** Replaced a naive `line.split(',')` suggestion with a state-machine CSV parser (`parseCsv`) that handles quoted commas, escaped quotes (`""`), and UTF-8 BOM headers, and updated `importProductsCsv` to skip existing SKUs instead of failing the whole import.
5. **Cleanup of Unused Sidebar Footer Controls (`index.html`, `js/app.js`):** Removed the extra "Local-first storage / Reset demo data / Clear all data" sidebar footer that was added during initial scaffolding so the navigation stays focused on the core workspace views.

---

## How I Tested the Generated Code

1. **Syntax & Module Checks:** Ran `node --check` on `js/app.js` and all view modules after edits to catch syntax or import issues early, and served the site over local HTTP (`python -m http.server 8000`) since ES modules require HTTP rather than `file://`.
2. **Product Validation & Catalog Flow:** Tested creating products with blank fields, negative prices, decimal stock quantities, and duplicate SKUs (including lowercase vs uppercase) to confirm field-level error messages appeared and invalid items were not saved. Checked search, category filtering, and sorting by price/stock/name.
3. **Inventory Edge Cases:** Verified increasing and decreasing stock updates `inventoryLogs` and `activities`, decreasing more than available stock is blocked with an error toast/inline message, and low-stock vs out-of-stock badges update immediately when thresholds change.
4. **Order Business Rules:**
   - Tried creating an order requesting more units than available (both in one line and across duplicate line items for the same product) and confirmed no stock was deducted.
   - Created valid multi-item orders and verified stock decreased accurately and revenue updated dynamically.
   - Cancelled a pending/processing order and checked that stock returned once, then verified cancelling again is blocked and `Cancelled` orders are excluded from total revenue.
   - Progressed an order to `Completed` and confirmed the status controls lock so it cannot move back to `Pending`.
5. **Persistence & Responsive Checks:** Reloaded the browser after creating/updating records to verify `stockflow.state.v1` in `LocalStorage` preserved everything, tested light/dark mode persistence, and checked desktop and mobile drawer layouts.

---

## Example of an Incorrect AI Suggestion & How I Handled It

### Issue: Non-Atomic Stock Deduction & Duplicate-Item Bypass in `createOrder()`
An early AI-generated version of `createOrder()` looped through `items` once, checked `item.quantity <= product.stock` per line, and immediately subtracted `product.stock -= quantity` inside the same loop.

That introduced two bugs:
1. **Duplicate line items bypassed stock validation:** If a product had `3` units in stock and an order included two rows for that same product with quantity `2` each, each individual check (`2 <= 3`) passed before failing—or worse, went negative (`3 - 2 - 2 = -1`).
2. **Partial mutation on failure:** If item #1 had enough stock and got deducted, and item #2 failed validation, item #1's stock remained modified in memory.

### How I Fixed It
In `js/orderService.js`, I split validation and mutation into two separate passes:
1. First, aggregate requested quantities per `productId` into a `Map`, validate every line item against `product.stock`, and build the full `lines` array without touching any product's stock.
2. Only after **every** product passes validation does the second loop deduct stock, write `inventoryLogs`, push the order, log the activity, and call `commit()`.

I also paired this with a `stockRestored: false` boolean flag on new orders so `cancelOrder()` checks both `order.status === 'Cancelled'` and `order.stockRestored`, guaranteeing stock can never be restored twice.


---

## Examples of AI-Generated Code Used

### 1. Order Status Progression & Cancellation Guard (`js/orderService.js`)
AI helped scaffold the service-layer pattern where every operation validates business rules first and returns a predictable `{ ok, data | error }` result instead of throwing inside view event handlers:

```js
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
```

### 2. Dynamic Revenue & Top-Selling Products (`js/analytics.js`)
AI generated the baseline aggregation helpers for filtering out cancelled orders before calculating revenue and unit totals:

```js
function getActiveOrders() {
  return getState().orders.filter((order) => order.status !== 'Cancelled');
}

export function getRevenue() {
  return roundCurrency(getActiveOrders().reduce((sum, order) => sum + order.total, 0));
}
```

---

## Modifications Made to AI-Generated Code

1. **Consistent HTML Escaping (`js/utils.js`, view files):** The first UI drafts interpolated product names, SKUs, customer names, and activity descriptions directly into template strings. I wrapped every user-entered or stored string with `escapeHtml()` before rendering into `innerHTML` to prevent broken markup or XSS.
2. **Navbar & Mobile Drawer Consolidation (`index.html`, `js/app.js`, `css/styles.css`):** Early generated layouts placed separate `.section-heading` headers inside every view plus a duplicate mobile header inside `.sidebar`. I moved view titles, subtitles, and contextual action buttons (`Import CSV`, `Export CSV`, `Add product`, `New order`, `Export report`) into a single sticky `.topbar` controlled by `VIEW_META` and `stockflow:view-action` events, and turned `.sidebar` directly into the slide-out drawer on screens `<= 860px`.
3. **Currency & Integer Safety (`js/utils.js`, `js/validators.js`):** Added `roundCurrency()` around order line totals and revenue sums to avoid floating-point drift (e.g. `19.99 * 3`), and enforced `Number.isInteger()` checks for stock quantities and low-stock thresholds.
4. **CSV Quote & Duplicate SKU Handling (`js/csv.js`):** Replaced a naive `line.split(',')` suggestion with a state-machine CSV parser (`parseCsv`) that handles quoted commas, escaped quotes (`""`), and UTF-8 BOM headers, and updated `importProductsCsv` to skip existing SKUs instead of failing the whole import.
5. **Cleanup of Unused Sidebar Footer Controls (`index.html`, `js/app.js`):** Removed the extra "Local-first storage / Reset demo data / Clear all data" sidebar footer that was added during initial scaffolding so the navigation stays focused on the core workspace views.

---

## How I Tested the Generated Code

1. **Syntax & Module Checks:** Ran `node --check` on `js/app.js` and all view modules after edits to catch syntax or import issues early, and served the site over local HTTP (`python -m http.server 8000`) since ES modules require HTTP rather than `file://`.
2. **Product Validation & Catalog Flow:** Tested creating products with blank fields, negative prices, decimal stock quantities, and duplicate SKUs (including lowercase vs uppercase) to confirm field-level error messages appeared and invalid items were not saved. Checked search, category filtering, and sorting by price/stock/name.
3. **Inventory Edge Cases:** Verified increasing and decreasing stock updates `inventoryLogs` and `activities`, decreasing more than available stock is blocked with an error toast/inline message, and low-stock vs out-of-stock badges update immediately when thresholds change.
4. **Order Business Rules:**
   - Tried creating an order requesting more units than available (both in one line and across duplicate line items for the same product) and confirmed no stock was deducted.
   - Created valid multi-item orders and verified stock decreased accurately and revenue updated dynamically.
   - Cancelled a pending/processing order and checked that stock returned once, then verified cancelling again is blocked and `Cancelled` orders are excluded from total revenue.
   - Progressed an order to `Completed` and confirmed the status controls lock so it cannot move back to `Pending`.
5. **Persistence & Responsive Checks:** Reloaded the browser after creating/updating records to verify `stockflow.state.v1` in `LocalStorage` preserved everything, tested light/dark mode persistence, and checked desktop and mobile drawer layouts.

---

## Example of an Incorrect AI Suggestion & How I Handled It

### Issue: Non-Atomic Stock Deduction & Duplicate-Item Bypass in `createOrder()`
An early AI-generated version of `createOrder()` looped through `items` once, checked `item.quantity <= product.stock` per line, and immediately subtracted `product.stock -= quantity` inside the same loop.

That introduced two bugs:
1. **Duplicate line items bypassed stock validation:** If a product had `3` units in stock and an order included two rows for that same product with quantity `2` each, each individual check (`2 <= 3`) passed before failing—or worse, went negative (`3 - 2 - 2 = -1`).
2. **Partial mutation on failure:** If item #1 had enough stock and got deducted, and item #2 failed validation, item #1's stock remained modified in memory.

### How I Fixed It
In `js/orderService.js`, I split validation and mutation into two separate passes:
1. First, aggregate requested quantities per `productId` into a `Map`, validate every line item against `product.stock`, and build the full `lines` array without touching any product's stock.
2. Only after **every** product passes validation does the second loop deduct stock, write `inventoryLogs`, push the order, log the activity, and call `commit()`.

I also paired this with a `stockRestored: false` boolean flag on new orders so `cancelOrder()` checks both `order.status === 'Cancelled'` and `order.stockRestored`, guaranteeing stock can never be restored twice.