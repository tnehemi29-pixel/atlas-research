'use client';

import { useEnteredPrice } from '@/lib/retail/enteredPrice';
import { formatPrice } from '@/lib/utils/format';

/** Band status when no quote was retrieved: says so, or shows the user's price. */
export function MissingPriceStatus() {
  const entered = useEnteredPrice();
  if (entered !== null) {
    return (
      <div className="max-w-xs sm:text-right">
        <p className="text-3xl font-semibold tabular-nums">{formatPrice(entered)}</p>
        <p className="mt-0.5 text-xs text-emerald-100">Entered by you, not a live quote</p>
      </div>
    );
  }
  return (
    <div className="max-w-xs sm:text-right">
      <p className="text-sm font-semibold">Share price unavailable</p>
      <p className="mt-0.5 text-xs leading-relaxed text-emerald-100">
        No market-data source is connected, so price-based figures are hidden rather than guessed.
      </p>
    </div>
  );
}
