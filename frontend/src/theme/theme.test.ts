import { describe, expect, it } from 'vitest';
import { createThemeStore, THEME_STORAGE_KEY } from './theme';

// A storage with the same two methods the store uses, kept in a map.
function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as unknown as Storage;
}

// Storage that the browser has blocked: every call throws.
function blockedStorage(): Storage {
  const blocked = () => {
    throw new DOMException('Storage is blocked', 'SecurityError');
  };
  return { getItem: blocked, setItem: blocked } as unknown as Storage;
}

function newRoot(): HTMLElement {
  return document.createElement('div');
}

describe('reading the stored choice', () => {
  it('is light when nothing is stored', () => {
    expect(createThemeStore(() => memoryStorage(), newRoot()).getTheme()).toBe('light');
  });

  it('is light when the stored value is not a known mode', () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: 'blue' });
    expect(createThemeStore(() => storage, newRoot()).getTheme()).toBe('light');
  });

  it('is light, without an error, when storage cannot be read', () => {
    const store = createThemeStore(blockedStorage, newRoot());
    expect(store.getTheme()).toBe('light');
  });

  it('reads back a dark choice stored earlier, and shows it on the root element', () => {
    const root = newRoot();
    const store = createThemeStore(() => memoryStorage({ [THEME_STORAGE_KEY]: 'dark' }), root);
    expect(store.getTheme()).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });
});

describe('setting the choice', () => {
  it('sets dark on the root and stores it, and the root is already dark when listeners run', () => {
    const root = newRoot();
    const storage = memoryStorage();
    const store = createThemeStore(() => storage, root);
    const modeSeenByListeners: (string | undefined)[] = [];
    store.subscribe(() => modeSeenByListeners.push(root.dataset.theme));

    store.setTheme('dark');

    expect(modeSeenByListeners).toEqual(['dark']);
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(store.getTheme()).toBe('dark');
  });

  it('sets light on the root and stores it when switching back', () => {
    const root = newRoot();
    const storage = memoryStorage();
    const store = createThemeStore(() => storage, root);

    store.setTheme('dark');
    store.setTheme('light');

    expect(root.dataset.theme).toBe('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('still switches for the session when storage cannot be written', () => {
    const root = newRoot();
    const store = createThemeStore(blockedStorage, root);

    expect(() => store.setTheme('dark')).not.toThrow();
    expect(store.getTheme()).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('stops telling a listener once it has unsubscribed', () => {
    const store = createThemeStore(() => memoryStorage(), newRoot());
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);

    store.setTheme('dark');
    unsubscribe();
    store.setTheme('light');

    expect(calls).toBe(1);
  });
});
