// The colour theme. The data-theme attribute on <html> is the truth: index.html sets it from
// localStorage before the first paint, and styles.css holds the colours of each theme.

export type Theme = 'dark' | 'light';

/** Also read in index.html. Kept apart from the practice record: it is per browser, never synced. */
const THEME_KEY = 'fretsense.theme.v1';

const listeners = new Set<() => void>();

export const otherTheme = (theme: Theme): Theme => (theme === 'light' ? 'dark' : 'light');

export const getTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage unavailable: the choice lasts until the page is closed.
  }
  listeners.forEach((fn) => fn());
}

export function subscribeTheme(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
