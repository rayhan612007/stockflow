const THEME_KEY = 'stockflow.theme';

export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function syncThemeLabel() {
  const toggle = document.querySelector('[data-theme-toggle]');
  if (!toggle) return;

  const dark = getTheme() === 'dark';
  toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  toggle.setAttribute('title', dark ? 'Light mode' : 'Dark mode');
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn('[StockFlow] Unable to save theme preference.', error);
  }
  syncThemeLabel();
}

export function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch (error) {
    saved = null;
  }

  document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light';
  syncThemeLabel();
}

export function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}
