import { escapeHtml } from './utils.js';

let toastStack = null;

function getToastStack() {
  if (!toastStack) {
    toastStack = document.createElement('div');
    toastStack.className = 'toast-stack';
    toastStack.setAttribute('role', 'status');
    toastStack.setAttribute('aria-live', 'polite');
    document.body.append(toastStack);
  }

  return toastStack;
}

export function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  getToastStack().append(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

export function confirmAction({
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog confirm-dialog';
    dialog.innerHTML = `
      <header class="dialog-head">
        <h2>${escapeHtml(title)}</h2>
      </header>
      <div class="dialog-body">
        <p class="muted">${escapeHtml(message)}</p>
      </div>
      <footer class="dialog-actions">
        <button class="btn btn-ghost" type="button" data-modal-cancel>${escapeHtml(cancelLabel)}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-modal-confirm>${escapeHtml(confirmLabel)}</button>
      </footer>
    `;

    document.body.append(dialog);

    function finish(result) {
      dialog.close();
      dialog.remove();
      resolve(result);
    }

    dialog.querySelector('[data-modal-confirm]').addEventListener('click', () => finish(true));
    dialog.querySelector('[data-modal-cancel]').addEventListener('click', () => finish(false));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) finish(false);
    });

    dialog.showModal();
  });
}
