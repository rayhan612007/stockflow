# StockFlow — Smart Inventory & Order Management System

StockFlow is a client-side inventory and order management dashboard built with **HTML5**, **CSS3**, **Vanilla JavaScript (ES6+ modules)**, and **LocalStorage**. It allows an operations admin to manage products, monitor and adjust stock levels, process customer orders with strict stock/status business rules, track an audit log, and inspect real-time analytics.

## Live Demo

- **Live URL:** _Add your deployed URL here (e.g., GitHub Pages, Netlify, or Vercel)_
- **Repository:** `https://github.com/rayhan612007/stackoverflow`

---

## Features

### Core Modules
- **Dashboard & Analytics (`js/analytics.js`, `js/views/dashboard.js`)**
  - Dynamically computes total products, total orders, total revenue (excluding `Cancelled` orders), low/out-of-stock alerts, top-selling products by units sold, and recent orders.
  - Quick actions for creating an order, adding a product, reviewing stock alerts, and exporting CSV reports.
- **Product Management (`js/productService.js`, `js/validators.js`, `js/views/products.js`)**
  - Create, edit, and delete products (`id`, `name`, `sku`, `category`, `price`, `stock`, `lowStockThreshold`).
  - Field validation for required values, unique case-insensitive SKUs, non-negative prices, and non-negative whole-number stock/thresholds.
  - Search by name or SKU, filter by category, and sort by name, price, or stock (ascending/descending).
- **Inventory Management (`js/inventoryService.js`, `js/views/inventory.js`)**
  - View current stock levels and configure per-product low-stock thresholds.
  - Increase or decrease stock with reasons and full adjustment history (`inventoryLogs`).
  - Automatically flags **In stock**, **Low stock**, and **Out of stock** items while preventing negative stock.
- **Order Management (`js/orderService.js`, `js/views/orders.js`)**
  - Create multi-item customer orders, inspect line-item order details, search orders, and filter by status (`Pending`, `Processing`, `Shipped`, `Completed`, `Cancelled`).
  - **Enforced business rules:**
    - Aggregates quantities per product and blocks order creation without partial mutation if stock is insufficient.
    - Deducts product stock and writes inventory log entries on order creation.
    - Restores stock on cancellation once only (guarded by `order.stockRestored` and `status`).
    - Status progresses forward only (`Pending → Processing → Shipped → Completed`); `Completed` and `Cancelled` orders are locked.
- **Activity Log (`js/activityService.js`, `js/views/activity.js`)**
  - Records timestamped descriptions for product creations/updates/deletions, inventory adjustments/threshold updates, order creations, status transitions, and cancellations.
  - Supports searching and filtering by activity type (`All`, `Orders`, `Products`, `Inventory`).
- **UI/UX & Persistence (`js/storage.js`, `js/state.js`, `js/toastAndModal.js`, `js/renderState.js`)**
  - Responsive layout across desktop, tablet, and mobile with a slide-out navigation drawer.
  - Loading state, empty states with recovery actions, toast notifications, and confirmation dialogs before destructive actions.
  - Automatic demo seed data on first load persisted under `stockflow.state.v1` in `localStorage`.

### Bonus Features
- **Smart Low-Stock Alerts (`js/alertsModal.js`):** Header notification badge and modal prioritizing out-of-stock items before low-stock items, with one-click restock actions.
- **CSV Export (`js/csv.js`):** Export product catalog, item-level order reports, inventory levels, stock adjustment history, and activity logs.
- **CSV Product Import (`js/csv.js`):** Bulk-import products from CSV with a downloadable template and automatic skipping of duplicate SKUs.
- **Dark Mode (`js/theme.js`):** Light/dark theme switcher persisted in `localStorage` (`stockflow.theme`).

---

## Tech Stack

- **Markup:** HTML5
- **Styling:** CSS3 (custom properties, responsive CSS Grid/Flexbox, light/dark themes)
- **Logic:** Vanilla JavaScript (ES6+ modules — no frameworks, build tools, or external runtime dependencies)
- **Persistence:** Browser `LocalStorage`

---

## Setup & Running Locally

> **Important:** StockFlow uses native ES modules (`<script type="module" src="js/app.js">`). Opening `index.html` directly via `file://` will fail due to browser CORS restrictions on module scripts. Serve the project over a local HTTP server instead.

### 1. Clone the repository
```bash
git clone https://github.com/rayhan612007/stackoverflow.git
cd stackoverflow
```

### 2. Start a local HTTP server

Using **Python 3**:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

**Alternative options:**
- **Node.js:** `npx serve .` (open the printed local URL)
- **VS Code:** Install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**.

### 3. Resetting Demo Data
Demo data is seeded automatically on the first load when `localStorage` is empty. To reset back to the initial demo dataset at any time, clear the `stockflow.state.v1` key in browser DevTools (`Application → Local Storage`) and reload the page.

---

## Project Structure

```text
.
├── index.html               # App shell, sidebar drawer, top navbar, and view mount points
├── assets/
│   └── logo.svg             # Brand mark / SVG favicon
├── css/
│   └── styles.css           # Layout, components, dark mode, and responsive breakpoints
├── js/
│   ├── app.js               # Entry point, routing, topbar metadata, and global event handlers
│   ├── state.js             # Singleton store, subscriber notifications, and state commit
│   ├── storage.js           # LocalStorage persistence and demo seed data
│   ├── validators.js        # Product input validation rules
│   ├── productService.js    # Product CRUD, search, category filter, and sorting
│   ├── inventoryService.js  # Stock adjustments, thresholds, and status helpers
│   ├── orderService.js      # Order creation, status rules, and atomic stock updates
│   ├── activityService.js   # Audit trail logging helpers
│   ├── analytics.js         # Dynamic dashboard metrics and top-seller calculations
│   ├── csv.js               # CSV parsing, template download, import, and report exports
│   ├── alertsModal.js       # Stock alerts modal
│   ├── quickActions.js      # Quick product/order creation modals
│   ├── renderState.js       # Loading and empty state templates
│   ├── theme.js             # Dark/light theme initialization and toggling
│   ├── toastAndModal.js     # Toast notifications and confirmation dialogs
│   ├── utils.js             # ID generation, currency/date formatting, and HTML escaping
│   └── views/
│       ├── dashboard.js     # Dashboard view
│       ├── products.js      # Products catalog view
│       ├── inventory.js     # Inventory & adjustment history view
│       ├── orders.js        # Orders management view
│       └── activity.js      # Activity log view
├── screenshots/             # Application screenshots
├── AI_USAGE.md              # Documented AI prompts and usage notes
└── README.md
```

---

## Screenshots

| View | Preview |
| --- | --- |
| Dashboard | ![Dashboard](screenshots/dashboard.png) |
| Dark Mode | ![Dark Mode](screenshots/dark-mode.png) |
| Products | ![Products](screenshots/products.png) |
| Inventory | ![Inventory](screenshots/inventory.png) |
| Orders | ![Orders](screenshots/orders.png) |
| Activity Log | ![Activity Log](screenshots/activity.png) |
| Stock Alerts | ![Stock Alerts](screenshots/alerts.png) |
| Export Report | ![Export Report](screenshots/export-report.png) |
| Import CSV | ![Import CSV](screenshots/import-products.png) |
| Mobile Dashboard | ![Mobile Dashboard](screenshots/mobile-dashboard.png) |
| Mobile Navigation | ![Mobile Navigation](screenshots/mobile-nav.png) |

---

## AI Usage

AI assistant usage, prompts, and review notes are documented in [AI_USAGE.md](AI_USAGE.md).
