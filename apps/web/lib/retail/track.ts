import type { RetailEvent } from './beta';

/** Fire-and-forget beta usage event. Never throws, never blocks the UI. */
export function track(event: RetailEvent, ticker?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    void fetch('/api/v1/retail/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, ticker: ticker ?? null }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}
