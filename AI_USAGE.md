# AI Usage Documentation — StockFlow

## Meaningful Prompts Used
1. Project Architecture & LocalStorage State Engine
> "Design a modular ES6 (<script type="module">) folder structure for StockFlow—an Inventory and Order Management System built with HTML5, CSS3, Vanilla JS, and LocalStorage. Define the data schemas for products, inventoryLogs, orders, and activities, and write storage.js and state.js with safe JSON parsing, default seed data, a reset-demo helper, and a renderAll() subscriber pattern."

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