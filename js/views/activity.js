import { getActivities, subscribe } from '../state.js';
import { escapeHtml, formatDateTime } from '../utils.js';
import { renderEmpty } from '../renderState.js';

const TYPE_OPTIONS = [
  { value: 'All', label: 'All activity' },
  { value: 'product', label: 'Products' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'order', label: 'Orders' },
  { value: 'system', label: 'System' },
];

function activityItem(activity) {
  return `
    <li class="timeline-item">
      <p>
        <span class="badge badge-neutral">${escapeHtml(activity.type)}</span>
        ${escapeHtml(activity.description)}
      </p>
      <time datetime="${escapeHtml(activity.timestamp)}">${escapeHtml(formatDateTime(activity.timestamp))}</time>
    </li>
  `;
}

export function mountActivity(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="section-heading">
      <div>
        <h1>Activity Log</h1>
        <p class="muted">Every product, inventory and order change in one place.</p>
      </div>
      <span class="pill pill-ok" id="activity-count">0 entries</span>
    </div>

    <div class="toolbar">
      <div class="field grow">
        <label for="activity-search">Search</label>
        <input id="activity-search" class="input" type="search" placeholder="Search activity..." autocomplete="off" />
      </div>
      <div class="field">
        <label for="activity-type">Type</label>
        <select id="activity-type" class="input">
          ${TYPE_OPTIONS.map(
            (option) => `<option value="${option.value}">${option.label}</option>`,
          ).join('')}
        </select>
      </div>
    </div>

    <section class="card">
      <ul id="activity-list" class="timeline"></ul>
      <div id="activity-empty" hidden></div>
    </section>
  `;

  const searchInput = root.querySelector('#activity-search');
  const typeSelect = root.querySelector('#activity-type');
  const list = root.querySelector('#activity-list');
  const empty = root.querySelector('#activity-empty');
  const count = root.querySelector('#activity-count');

  function render() {
    const term = searchInput.value.trim().toLowerCase();
    const type = typeSelect.value;
    const allActivities = getActivities();
    const hasActivities = allActivities.length > 0;

    const activities = allActivities.filter((activity) => {
      const matchesType = type === 'All' || activity.type === type;
      const matchesSearch =
        !term ||
        activity.description.toLowerCase().includes(term) ||
        activity.type.toLowerCase().includes(term);
      return matchesType && matchesSearch;
    });

    list.innerHTML = activities.map(activityItem).join('');
    empty.hidden = activities.length > 0;
    count.textContent = `${activities.length} ${activities.length === 1 ? 'entry' : 'entries'}`;

    if (activities.length) {
      empty.innerHTML = '';
      return;
    }

    empty.innerHTML = hasActivities
      ? renderEmpty('No activity matches your filters.', 'Try another search or type.', [
          { label: 'Clear filters', action: 'clear-filters' },
        ])
      : renderEmpty('No activity yet.', 'Product, inventory and order actions will appear here.', [
          { label: 'Go to dashboard', view: 'dashboard', variant: 'primary' },
        ]);
  }

  searchInput.addEventListener('input', render);
  typeSelect.addEventListener('change', render);
  empty.addEventListener('click', (event) => {
    const button = event.target.closest('[data-empty-action]');
    if (!button) return;

    if (button.dataset.emptyAction === 'clear-filters') {
      searchInput.value = '';
      typeSelect.value = 'All';
      render();
    }
  });

  subscribe(render);
  render();
}
