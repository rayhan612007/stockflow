import { escapeHtml } from './utils.js';

export function renderLoading(message = 'Loading...') {
  return `
    <div class="state-block" role="status" aria-live="polite">
      <span class="spinner" aria-hidden="true"></span>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

export function renderEmpty(message = 'Nothing to show yet.', hint = '') {
  return `
    <div class="empty-state">
      <p>${escapeHtml(message)}</p>
      ${hint ? `<p class="muted">${escapeHtml(hint)}</p>` : ''}
    </div>
  `;
}
