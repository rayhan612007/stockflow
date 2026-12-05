import { mountDashboard } from './views/dashboard.js';
import { mountProducts } from './views/products.js';
import { mountInventory } from './views/inventory.js';
import { mountOrders } from './views/orders.js';
import { mountActivity } from './views/activity.js';
import { renderLoading } from './renderState.js';
import { getOrders, getProducts, subscribe } from './state.js';
import { getLowStockProducts, getOutOfStockProducts } from './inventoryService.js';
import { escapeHtml, formatHeaderDate, formatTime } from './utils.js';
import { showToast } from './toastAndModal.js';
import { initTheme, toggleTheme } from './theme.js';
import { openAlertsDialog } from './alertsModal.js';

initTheme();

const loader = document.createElement('div');
loader.className = 'app-loading';
loader.innerHTML = renderLoading('Loading StockFlow...');
document.body.append(loader);

function mountViews() {
  try {
    mountDashboard(document.querySelector('#dashboard'));
    mountProducts(document.querySelector('#products'));
    mountInventory(document.querySelector('#inventory'));
    mountOrders(document.querySelector('#orders'));
    mountActivity(document.querySelector('#activity'));
  } finally {
    loader.remove();
  }
}

requestAnimationFrame(() => requestAnimationFrame(mountViews));

const links = [...document.querySelectorAll('.nav-link')];
const views = [...document.querySelectorAll('.view')];
const layout = document.querySelector('.layout');
const navToggle = document.querySelector('[data-nav-toggle]');
const topbarTitle = document.querySelector('#topbar-title');
const topbarSubtitle = document.querySelector('#topbar-subtitle');
const topbarActions = document.querySelector('#topbar-view-actions');
const mobileNav = window.matchMedia('(max-width: 860px)');
let navOpen = false;
let activeView = 'dashboard';

const VIEW_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Live snapshot of your store.',
    actions: [{ label: 'Export report', action: 'export-report', variant: 'ghost' }],
  },
  products: {
    title: 'Products',
    subtitle: 'Create, edit and organize your catalog.',
    actions: [
      { label: 'Import CSV', action: 'import-csv', variant: 'ghost' },
      { label: 'Export CSV', action: 'export-csv', variant: 'ghost' },
      { label: 'Add product', action: 'add-product', variant: 'primary' },
    ],
  },
  inventory: {
    title: 'Inventory',
    subtitle: 'Track stock levels and every adjustment.',
    actions: [{ label: 'Export CSV', action: 'export-csv', variant: 'ghost' }],
  },
  orders: {
    title: 'Orders',
    subtitle: 'Create and track customer orders.',
    actions: [
      { label: 'Export CSV', action: 'export-csv', variant: 'ghost' },
      { label: 'New order', action: 'new-order', variant: 'primary' },
    ],
  },
  activity: {
    title: 'Activity Log',
    subtitle: 'Every important action, with a timestamp.',
    actions: [{ label: 'Export CSV', action: 'export-csv', variant: 'ghost' }],
  },
};

function renderTopbar(name) {
  const meta = VIEW_META[name] || VIEW_META.dashboard;
  if (topbarTitle) topbarTitle.textContent = meta.title;
  if (topbarSubtitle) topbarSubtitle.textContent = meta.subtitle;
  if (topbarActions) {
    topbarActions.innerHTML = meta.actions
      .map(
        (item) =>
          `<button class="btn btn-${escapeHtml(item.variant)}" type="button" data-topbar-action="${escapeHtml(item.action)}">${escapeHtml(item.label)}</button>`,
      )
      .join('');
  }
}

function showView(name) {
  activeView = VIEW_META[name] ? name : 'dashboard';

  links.forEach((link) => {
    const active = link.dataset.view === activeView;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  views.forEach((view) => {
    view.hidden = view.id !== activeView;
  });

  renderTopbar(activeView);
}

function setNavOpen(open) {
  const wasOpen = navOpen;
  navOpen = Boolean(open) && mobileNav.matches;
  document.body.classList.toggle('nav-open', navOpen);
  if (layout) layout.inert = navOpen;

  if (navToggle) {
    navToggle.setAttribute('aria-expanded', String(navOpen));
    navToggle.setAttribute(
      'aria-label',
      navOpen ? 'Close navigation menu' : 'Open navigation menu',
    );
  }

  if (navOpen) {
    const focusTarget = document.querySelector('.nav-link.is-active') || document.querySelector('.nav-link');
    window.setTimeout(() => {
      if (navOpen) focusTarget?.focus();
    }, 0);
  } else if (wasOpen && mobileNav.matches) {
    navToggle?.focus();
  }
}

function updateNavCounts() {
  const counts = {
    products: getProducts().length,
    inventory: getLowStockProducts().length + getOutOfStockProducts().length,
    orders: getOrders().length,
  };

  Object.entries(counts).forEach(([name, value]) => {
    const badge = document.querySelector(`[data-nav-count="${name}"]`);
    if (badge) badge.textContent = String(value);
  });

  const notificationCount = document.querySelector('[data-notification-count]');
  const notificationButton = document.querySelector('[data-notifications]');
  if (notificationCount) {
    notificationCount.textContent = String(counts.inventory);
    notificationCount.hidden = counts.inventory === 0;
  }
  if (notificationButton) {
    notificationButton.classList.toggle('has-alerts', counts.inventory > 0);
    notificationButton.setAttribute(
      'aria-label',
      counts.inventory === 1 ? '1 stock alert' : `${counts.inventory} stock alerts`,
    );
    notificationButton.title = `${counts.inventory} stock alert${counts.inventory === 1 ? '' : 's'}`;
  }
}

function updateClock() {
  const date = document.querySelector('#header-date');
  const time = document.querySelector('#header-time');
  const now = new Date();
  if (date) date.textContent = formatHeaderDate(now);
  if (time) time.textContent = formatTime(now);
}

function closeDialogFrom(target) {
  const closeButton = target.closest('[data-close], [data-action="close"]');
  if (closeButton) {
    const dialog = closeButton.closest('dialog');
    if (dialog) dialog.close();
    return;
  }

  if (target instanceof HTMLDialogElement && target.open) {
    target.close();
  }
}

window.addEventListener('stockflow:navigate', (event) => {
  const view = event.detail?.view;
  if (!view) return;

  showView(view);
  setNavOpen(false);
});

document.addEventListener('click', (event) => {
  const topbarAction = event.target.closest('[data-topbar-action]');
  if (topbarAction) {
    window.dispatchEvent(
      new CustomEvent('stockflow:view-action', {
        detail: { view: activeView, action: topbarAction.dataset.topbarAction },
      }),
    );
    return;
  }

  if (event.target.closest('[data-notifications]')) {
    openAlertsDialog();
    return;
  }

  if (event.target.closest('[data-theme-toggle]')) {
    const theme = toggleTheme();
    showToast(`${theme === 'dark' ? 'Dark' : 'Light'} mode enabled.`);
    return;
  }

  if (event.target.closest('[data-nav-toggle]')) {
    setNavOpen(!navOpen);
    return;
  }

  const navLink = event.target.closest('.nav-link');
  if (navLink) {
    showView(navLink.dataset.view);
    setNavOpen(false);
    return;
  }

  if (event.target.closest('[data-nav-close]')) {
    setNavOpen(false);
    return;
  }

  const viewTarget = event.target.closest('[data-view-target]');
  if (viewTarget) {
    const dialog = viewTarget.closest('dialog');
    if (dialog?.open) dialog.close();
    showView(viewTarget.dataset.viewTarget);
    setNavOpen(false);

    if (viewTarget.dataset.viewAction) {
      window.dispatchEvent(
        new CustomEvent('stockflow:view-action', {
          detail: { action: viewTarget.dataset.viewAction },
        }),
      );
    }
    return;
  }

  closeDialogFrom(event.target);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navOpen) {
    setNavOpen(false);
  }
});

mobileNav.addEventListener('change', () => setNavOpen(false));

subscribe(updateNavCounts);
updateNavCounts();
updateClock();
window.setInterval(updateClock, 30000);
showView('dashboard');
