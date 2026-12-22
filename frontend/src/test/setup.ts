import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { setSession } from '../features/sign-in/session';
import { SESSION } from './fixtures';

// Radix Select and jsdom: these browser APIs are missing in jsdom, and Radix calls them when a select opens.
if (!Element.prototype.hasPointerCapture) Element.prototype.hasPointerCapture = () => false;
if (!Element.prototype.releasePointerCapture) Element.prototype.releasePointerCapture = () => undefined;
if (!Element.prototype.setPointerCapture) Element.prototype.setPointerCapture = () => undefined;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => undefined;

// jsdom has no matchMedia. The theme asks it for the device's light or dark setting. Tests get a light device,
// and a test that needs a dark one builds its own query (theme.test.ts).
if (typeof window.matchMedia === 'undefined') {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList;
}

// Recharts sizes its charts with a ResizeObserver, which jsdom doesn't have. The charts stay empty in tests anyway.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

// Every test starts signed in, so the sign-in gate doesn't stand in front of the page under test. The sign-in tests sign out.
beforeEach(() => {
  setSession(SESSION);
});

afterEach(() => {
  cleanup();
  setSession(null);
});
