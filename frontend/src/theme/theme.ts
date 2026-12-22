// The light, dark or System choice (spec 2.4). It is kept in this browser, not the database, so `npm run seed` doesn't change it.
import { useSyncExternalStore } from 'react';

// The choice the person makes. System follows the device's own light or dark setting.
export type Theme = 'light' | 'dark' | 'system';
// The mode in effect, which the colours follow. System resolves to one of these.
export type Mode = 'light' | 'dark';

// index.html reads this key and this query before the first paint, so the three must match.
export const THEME_STORAGE_KEY = 'accountable-theme';
export const DARK_DEVICE_QUERY = '(prefers-color-scheme: dark)';

export interface ThemeStore {
  getTheme(): Theme;
  getMode(): Mode;
  setTheme(theme: Theme): void;
  subscribe(listener: () => void): () => void;
}

// Light unless the stored choice is dark or System. Unknown values, and storage that can't be read, mean light.
function readStoredTheme(getStorage: () => Storage): Theme {
  try {
    const stored = getStorage().getItem(THEME_STORAGE_KEY);
    return stored === 'dark' || stored === 'system' ? stored : 'light';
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

function modeFor(theme: Theme, deviceIsDark: boolean): Mode {
  if (theme === 'system') return deviceIsDark ? 'dark' : 'light';
  return theme;
}

// `system` is the device's light or dark query. Its changes reach the page while the choice is System (spec 2.4).
// The mode is set on the root element before listeners run, so listeners that read the colours see the new values.
export function createThemeStore(getStorage: () => Storage, root: HTMLElement, system: MediaQueryList): ThemeStore {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  let theme = readStoredTheme(getStorage);
  let mode = modeFor(theme, system.matches);
  root.dataset.theme = mode;

  system.addEventListener('change', () => {
    const next = modeFor(theme, system.matches);
    if (next === mode) return;
    mode = next;
    root.dataset.theme = next;
    notify();
  });

  return {
    getTheme: () => theme,
    getMode: () => mode,
    setTheme(next) {
      theme = next;
      mode = modeFor(next, system.matches);
      root.dataset.theme = mode;
      writeStoredTheme(getStorage, next);
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const themeStore = createThemeStore(
  () => window.localStorage,
  document.documentElement,
  window.matchMedia(DARK_DEVICE_QUERY),
);

// The choice, for the menu's marker, and the mode, for the colours. Both re-render their readers when they change.
export function useTheme() {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.getTheme);
  const mode = useSyncExternalStore(themeStore.subscribe, themeStore.getMode);
  return { theme, mode, setTheme: themeStore.setTheme };
}
