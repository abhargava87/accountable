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

// The device's light or dark setting. A test can change it, and it tells its listeners, as a browser does.
function fakeDevice(dark = false) {
  const listeners = new Set<() => void>();
  const query = {
    matches: dark,
    addEventListener: (_event: string, listener: () => void) => void listeners.add(listener),
  };
  return {
    device: query as unknown as MediaQueryList,
    setDark(value: boolean) {
      query.matches = value;
      listeners.forEach((listener) => listener());
    },
  };
}

const LIGHT_DEVICE = fakeDevice().device;

describe('reading the stored choice', () => {
  it('is light when nothing is stored', () => {
    const store = createThemeStore(() => memoryStorage(), newRoot(), LIGHT_DEVICE);
    expect(store.getTheme()).toBe('light');
    expect(store.getMode()).toBe('light');
  });

  it('is light when the stored value is not a known choice', () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: 'blue' });
    expect(createThemeStore(() => storage, newRoot(), LIGHT_DEVICE).getTheme()).toBe('light');
  });

  it('is light, without an error, when storage cannot be read', () => {
    const store = createThemeStore(blockedStorage, newRoot(), LIGHT_DEVICE);
    expect(store.getTheme()).toBe('light');
  });

  it('reads back a dark choice stored earlier, and shows it on the root element', () => {
    const root = newRoot();
    const store = createThemeStore(() => memoryStorage({ [THEME_STORAGE_KEY]: 'dark' }), root, LIGHT_DEVICE);
    expect(store.getTheme()).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('reads back a System choice stored earlier', () => {
    const store = createThemeStore(() => memoryStorage({ [THEME_STORAGE_KEY]: 'system' }), newRoot(), LIGHT_DEVICE);
    expect(store.getTheme()).toBe('system');
  });
});

describe('setting the choice', () => {
  it('sets dark on the root and stores it, and the root is already dark when listeners run', () => {
    const root = newRoot();
    const storage = memoryStorage();
    const store = createThemeStore(() => storage, root, LIGHT_DEVICE);
    const modeSeenByListeners: (string | undefined)[] = [];
    store.subscribe(() => modeSeenByListeners.push(root.dataset.theme));

    store.setTheme('dark');

    expect(modeSeenByListeners).toEqual(['dark']);
    expect(root.dataset.theme).toBe('dark');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(store.getTheme()).toBe('dark');
    expect(store.getMode()).toBe('dark');
  });

  it('sets light on the root and stores it when switching back', () => {
    const root = newRoot();
    const storage = memoryStorage();
    const store = createThemeStore(() => storage, root, LIGHT_DEVICE);

    store.setTheme('dark');
    store.setTheme('light');

    expect(root.dataset.theme).toBe('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('still switches for the session when storage cannot be written', () => {
    const root = newRoot();
    const store = createThemeStore(blockedStorage, root, LIGHT_DEVICE);

    expect(() => store.setTheme('dark')).not.toThrow();
    expect(store.getTheme()).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
  });

  it('stops telling a listener once it has unsubscribed', () => {
    const store = createThemeStore(() => memoryStorage(), newRoot(), LIGHT_DEVICE);
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);

    store.setTheme('dark');
    unsubscribe();
    store.setTheme('light');

    expect(calls).toBe(1);
  });
});

describe('the System choice', () => {
  it('is dark on a dark device, and light on a light one', () => {
    const dark = createThemeStore(() => memoryStorage(), newRoot(), fakeDevice(true).device);
    dark.setTheme('system');
    expect(dark.getTheme()).toBe('system');
    expect(dark.getMode()).toBe('dark');

    const light = createThemeStore(() => memoryStorage(), newRoot(), fakeDevice(false).device);
    light.setTheme('system');
    expect(light.getMode()).toBe('light');
  });

  it('follows the device as it changes, and tells listeners when the mode changes', () => {
    const device = fakeDevice(false);
    const root = newRoot();
    const store = createThemeStore(() => memoryStorage(), root, device.device);
    store.setTheme('system');
    let calls = 0;
    store.subscribe(() => calls++);

    device.setDark(true);
    expect(root.dataset.theme).toBe('dark');
    expect(store.getMode()).toBe('dark');
    expect(calls).toBe(1);

    device.setDark(false);
    expect(root.dataset.theme).toBe('light');
    expect(calls).toBe(2);
  });

  it('is kept as System, so a later reload still follows the device', () => {
    const storage = memoryStorage();
    createThemeStore(() => storage, newRoot(), LIGHT_DEVICE).setTheme('system');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(createThemeStore(() => storage, newRoot(), fakeDevice(true).device).getMode()).toBe('dark');
  });

  it('ignores the device when Light or Dark is chosen', () => {
    const device = fakeDevice(true);
    const root = newRoot();
    const store = createThemeStore(() => memoryStorage(), root, device.device);
    store.setTheme('light');
    let calls = 0;
    store.subscribe(() => calls++);

    device.setDark(false);
    device.setDark(true);

    expect(root.dataset.theme).toBe('light');
    expect(calls).toBe(0);
  });
});
