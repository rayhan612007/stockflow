import { mountDashboard } from './views/dashboard.js';
import { mountProducts } from './views/products.js';
import { mountInventory } from './views/inventory.js';
import { mountOrders } from './views/orders.js';

mountDashboard(document.querySelector('#dashboard'));
mountProducts(document.querySelector('#products'));
mountInventory(document.querySelector('#inventory'));
mountOrders(document.querySelector('#orders'));

const links = [...document.querySelectorAll('.nav-link')];
const views = [...document.querySelectorAll('.view')];

links.forEach((link) => {
  link.addEventListener('click', () => {
    links.forEach((item) => item.classList.toggle('is-active', item === link));
    views.forEach((view) => {
      view.hidden = view.id !== link.dataset.view;
    });
  });
});
