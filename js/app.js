import { mountDashboard } from './views/dashboard.js';
import { mountProducts } from './views/products.js';
import { mountInventory } from './views/inventory.js';
import { mountOrders } from './views/orders.js';
import { mountActivity } from './views/activity.js';
import { renderLoading } from './renderState.js';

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
const mobileNav = window.matchMedia('(max-width: 860px)');
let navOpen = false;

function showView(name) {
  links.forEach((link) => {
    const active = link.dataset.view === name;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  views.forEach((view) => {
    view.hidden = view.id !== name;
  });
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
    const closeButton = document.querySelector('.nav-close');
    window.setTimeout(() => {
      if (navOpen) closeButton?.focus();
    }, 0);
  } else if (wasOpen && mobileNav.matches) {
    navToggle?.focus();
  }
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

document.addEventListener('click', (event) => {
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
    showView(viewTarget.dataset.viewTarget);
    setNavOpen(false);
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

showView('dashboard');
