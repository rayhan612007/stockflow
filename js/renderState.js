import { escapeHtml } from './utils.js';

export function renderLoading(message = 'Loading...') {
  return `
    <div class="state-block" role="status" aria-live="polite">
      <span class="spinner" aria-hidden="true"></span>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

export function renderEmpty(message = 'Nothing to show yet.', hint = '', actions = []) {
  const buttons = actions
    .map((action) => {
      const attrs = [
        action.view ? `data-view-target="${escapeHtml(action.view)}"` : '',
        action.action ? `data-empty-action="${escapeHtml(action.action)}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      const variant = action.variant || 'ghost';

      return `<button class="btn btn-${variant}" type="button"${attrs ? ` ${attrs}` : ''}>${escapeHtml(action.label)}</button>`;
    })
    .join('');

  return `
    <div class="empty-state">
      <p class="empty-title">${escapeHtml(message)}</p>
      ${hint ? `<p class="muted">${escapeHtml(hint)}</p>` : ''}
      ${buttons ? `<div class="empty-actions">${buttons}</div>` : ''}
    </div>
  `;
}
