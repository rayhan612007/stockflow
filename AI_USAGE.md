# AI Usage Documentation — StockFlow

## Meaningful Prompts Used
1. Project Architecture & LocalStorage State Engine
> "Design a modular ES6 (<script type="module">) folder structure for StockFlow—an Inventory and Order Management System built with HTML5, CSS3, Vanilla JS, and LocalStorage. Define the data schemas for products, inventoryLogs, orders, and activities, and write storage.js and state.js with safe JSON parsing, default seed data, a reset-demo helper, and a renderAll() subscriber pattern."

2. Product Management & Validation Service
> "Write validators.js and productService.js in ES6 modules for StockFlow. Each product has id, name, sku, category, price, stock, and lowStockThreshold. Include validation (unique SKU, non-negative numbers, required fields), add/edit/delete operations returning { ok, data/error }, search by name/SKU, category filtering, and sorting by price or stock."

3. Inventory Management & Stock Adjustment History
> "Create inventoryService.js using ES6 modules to handle stock increases/decreases, low-stock threshold updates, and low-stock vs. out-of-stock status checks. Enforce that stock can never become negative, record every change in inventoryLogs with before/after values and timestamps, and log actions to activityService.js."

