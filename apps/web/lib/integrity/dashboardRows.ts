import type { DimensionStatusValue } from '@/lib/api/integrity';

/** A category counts as needing attention only when a check found something.
 * UNKNOWN means it was never checked (no investment case, no peers), which is
 * not a problem with the company. */
export function needsAttention(status: DimensionStatusValue): boolean {
  return status === 'NEEDS_REVIEW' || status === 'ERROR';
}

/** The stored check detail, reworded for a list where the category name is
 * already shown next to it. Anything not recognized is shown as stored. */
export function plainDetail(detail: string): string {
  if (/^WACC could not be calculated — market capitalization is unavailable/.test(detail))
    return 'Needs a market cap before it can be valued.';
  if (/^MARKET_DATA: freshness unknown/.test(detail)) return 'No share price loaded yet.';
  return detail
    .replace(
      /\b[A-Z]+(?:_[A-Z]+)*: freshness unknown — no timestamp is recorded\./g,
      'No date on record.',
    )
    .replace(
      /\b[A-Z]+(?:_[A-Z]+)* is (stale|expired|aging|current) \(last known as of (\d{4}-\d{2}-\d{2})[^)]*\)\./g,
      (_m, state: string, date: string) =>
        `${state[0]!.toUpperCase()}${state.slice(1)}, last updated ${date}.`,
    );
}
