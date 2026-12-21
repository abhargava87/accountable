// The light or dark choice (spec 2.4). It is kept in this browser, not the database, so `npm run seed` doesn't change it.
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

// index.html reads this key before the first paint, so the two must match.
export const THEME_STORAGE_KEY = 'accountable-theme';

export interface ThemeStore {
  getTheme(): Theme;
  setTheme(theme: Theme): void;
  subscribe(listener: () => void): () => void;
}

// Light unless the stored choice is dark. Unknown values, and storage that can't be read, mean light.
function readStoredTheme(getStorage: () => Storage): Theme {
  try {
    return getStorage().getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function writeStoredTheme(getStorage: () => Storage, theme: Theme): void {
  try {
    getStorage().setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage is blocked in some browser settings. The choice still applies for this session.
  }
}

// The mode is set on the root element first, so listeners that read the colours see the new values.
export function createThemeStore(getStorage: () => Storage, root: HTMLElement): ThemeStore {
  const listeners = new Set<() => void>();
  let theme = readStoredTheme(getStorage);
  root.dataset.theme = theme;

  return {
    getTheme: () => theme,
    setTheme(next) {
      theme = next;
      root.dataset.theme = next;
      writeStoredTheme(getStorage, next);
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const themeStore = createThemeStore(() => window.localStorage, document.documentElement);

export function useTheme() {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.getTheme);
  return { theme, setTheme: themeStore.setTheme };
}
