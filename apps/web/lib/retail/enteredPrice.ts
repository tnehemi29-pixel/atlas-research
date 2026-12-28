import { useEffect, useSyncExternalStore } from 'react';

/** The share price typed on the current page, so the company band above it can
 * stop saying no price is available. Lives only as long as that page. */
let current: number | null = null;
const listeners = new Set<() => void>();

function set(price: number | null) {
  if (price === current) return;
  current = price;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useEnteredPrice(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}

export function usePublishEnteredPrice(price: number | null) {
  useEffect(() => set(price), [price]);
  useEffect(() => () => set(null), []);
}
