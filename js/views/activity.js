import { getActivities, subscribe } from '../state.js';
import { escapeHtml, formatDateTime } from '../utils.js';
import { renderEmpty } from '../renderState.js';
import { showToast } from '../toastAndModal.js';
import { exportActivityLog } from '../csv.js';

const TYPE_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'order', label: 'Orders' },
  { value: 'product', label: 'Products' },
  { value: 'inventory', label: 'Inventory' },
];

function activityItem(activity) {
  return `
    <li class="activity-item">
      <span class="activity-type-dot type-${escapeHtml(activity.type)}" aria-hidden="true"></span>
      <div class="activity-item-main">
        <div class="activity-item-top">
          <span class="badge badge-neutral">${escapeHtml(activity.type)}</span>
          <time datetime="${escapeHtml(activity.timestamp)}">${escapeHtml(formatDateTime(activity.timestamp))}</time>
        </div>
        <p>${escapeHtml(activity.description)}</p>
      </div>
    </li>
  `;
}

export function mountActivity(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="toolbar">
      <div class="field grow">
        <label for="activity-search">Search</label>
        <input id="activity-search" class="input" type="search" placeholder="Search activity..." autocomplete="off" />
      </div>
    </div>

    <section class="card panel">
      <div class="card-head">
        <div>
          <h2>Recent activity</h2>
          <p class="muted">Newest first.</p>
        </div>
        <div class="segmented" id="activity-types" aria-label="Activity type filter">
          ${TYPE_OPTIONS.map(
            (option, index) =>
              `<button type="button" class="seg-pill${index === 0 ? ' is-active' : ''}" data-type="${option.value}">${option.label}</button>`,
          ).join('')}
        </div>
      </div>
      <ul id="activity-list" class="activity-feed activity-feed-lg"></ul>
      <div id="activity-empty" hidden></div>
      <p class="list-footnote" id="activity-count">0 entries</p>
    </section>
  `;

  const searchInput = root.querySelector('#activity-search');
  const typePills = root.querySelector('#activity-types');
  const list = root.querySelector('#activity-list');
  const empty = root.querySelector('#activity-empty');
  const count = root.querySelector('#activity-count');

  let activeType = 'All';

  function render() {
    const term = searchInput.value.trim().toLowerCase();
    const allActivities = getActivities();
    const hasActivities = allActivities.length > 0;

    const activities = allActivities.filter((activity) => {
      const matchesType = activeType === 'All' || activity.type === activeType;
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
  typePills.addEventListener('click', (event) => {
    const pill = event.target.closest('[data-type]');
    if (!pill) return;

    activeType = pill.dataset.type;
    typePills.querySelectorAll('[data-type]').forEach((button) => {
      button.classList.toggle('is-active', button === pill);
    });
    render();
  });

  empty.addEventListener('click', (event) => {
    const button = event.target.closest('[data-empty-action]');
    if (!button) return;

    if (button.dataset.emptyAction === 'clear-filters') {
      searchInput.value = '';
      activeType = 'All';
      typePills.querySelectorAll('[data-type]').forEach((pill) => {
        pill.classList.toggle('is-active', pill.dataset.type === 'All');
      });
      render();
    }
  });

  window.addEventListener('stockflow:view-action', (event) => {
    if (root.hidden) return;
    if (event.detail?.action === 'export-csv') {
      const count = exportActivityLog();
      showToast(`Exported ${count} activit${count === 1 ? 'y' : 'ies'}.`);
    }
  });

  subscribe(render);
  render();
}
