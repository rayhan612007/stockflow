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

try {
  mountDashboard(document.querySelector('#dashboard'));
  mountProducts(document.querySelector('#products'));
  mountInventory(document.querySelector('#inventory'));
  mountOrders(document.querySelector('#orders'));
  mountActivity(document.querySelector('#activity'));
} finally {
  loader.remove();
}

const links = [...document.querySelectorAll('.nav-link')];
const views = [...document.querySelectorAll('.view')];

function showView(name) {
  links.forEach((link) => link.classList.toggle('is-active', link.dataset.view === name));
  views.forEach((view) => {
    view.hidden = view.id !== name;
  });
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
  const navLink = event.target.closest('.nav-link');
  if (navLink) {
    showView(navLink.dataset.view);
    return;
  }

  closeDialogFrom(event.target);
});
