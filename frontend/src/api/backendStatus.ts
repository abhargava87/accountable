// Whether the backend is answering. The app shows "Accountable isn't running" while it isn't.
import { useSyncExternalStore } from 'react';

let down = false;
const listeners = new Set<() => void>();

export function setBackendDown(value: boolean): void {
  if (down === value) return;
  down = value;
  listeners.forEach((listener) => listener());
}

export function isBackendDown(): boolean {
  return down;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBackendDown(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => down,
    () => false,
  );
}
