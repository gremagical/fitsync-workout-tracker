import { APP_CONFIG } from '../config/appFlavor';

export function getInitialTheme() {
  try {
    const saved = localStorage.getItem(APP_CONFIG.themeKey);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function applyTheme(theme) {
  const isDark = theme === 'dark';
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = isDark ? 'dark' : 'light';

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#09090b' : '#f4f4f5');
  }

  try {
    localStorage.setItem(APP_CONFIG.themeKey, theme);
  } catch {
    // ignore
  }
}
