import type { DimensionStatusValue } from '@/lib/api/integrity';

/** A category counts as needing attention only when a check found something.
 * UNKNOWN means it was never checked (no investment case, no peers), which is
 * not a problem with the company. */
export function needsAttention(status: DimensionStatusValue): boolean {
  return status === 'NEEDS_REVIEW' || status === 'ERROR';
}

const NO_DEBT =
  'No total debt found in its SEC data. Enter it from the filing, or 0 if it has none.';

/** Stored wording → list wording, where the category is already shown. */
const REWORDINGS: [RegExp, string | ((...groups: string[]) => string)][] = [
  [
    /WACC could not be calculated — market capitalization is unavailable; provide a value to continue\./g,
    'Needs a market cap before it can be valued.',
  ],
  [/Total debt is unavailable — provide a value \([^)]*\) to compute equity value\./g, NO_DEBT],
  [
    /WACC could not be calculated — total debt is unavailable; provide a value \([^)]*\) to continue\./g,
    NO_DEBT,
  ],
  [
    /Analyst assumption required — historical cost of debt is unavailable[^.]*\. Enter [^.]*\./g,
    "Needs a borrowing rate from you: its filing doesn't list interest expense separately.",
  ],
  [/MARKET_DATA: freshness unknown — no timestamp is recorded\./g, 'No share price loaded yet.'],
  [/\b[A-Z_]+: freshness unknown — no timestamp is recorded\./g, 'No date on record.'],
  [
    /\b[A-Z_]+ is (stale|expired|aging|current) \(last known as of (\d{4}-\d{2}-\d{2})[^)]*\)\./g,
    (state, date) => `${state![0]!.toUpperCase()}${state!.slice(1)}, last updated ${date}.`,
  ],
  [
    /Data unavailable — no financial period is on record for this company\./g,
    'No annual statements in US format found at the SEC. Foreign and newly listed companies often have none.',
  ],
  [
    /Data unavailable for (FY\d{4}): ([^.]*)\./g,
    (year, items) => `Not found in the SEC data for ${year}: ${items}.`,
  ],
  [
    /Diluted shares outstanding is unavailable — provide a value to compute an implied share price\./g,
    'No diluted share count found in its SEC data. Enter it from the filing.',
  ],
  [
    /Only (\d+) peer\(s\) included \(minimum recommended: (\d+)\)[^.]*\./g,
    (n, min) =>
      `Only ${n} comparable ${n === '1' ? 'company' : 'companies'} found; ${min} or more is better.`,
  ],
  [
    /(\d+) peer\(s\) are missing core comps data and will show partial or Not Meaningful multiples: ([^.]*)\./g,
    (n, tickers) => `${n} ${n === '1' ? 'peer lacks' : 'peers lack'} full figures: ${tickers}.`,
  ],
];

function shorten(figure: string): string {
  const value = Number(figure.replace(/,/g, ''));
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumSignificantDigits: 5,
  }).format(value);
}

/** The stored check details in plain words. Anything not recognized is shown
 * as stored, with figures in the millions and up shortened. */
export function plainDetail(detail: string): string {
  let text = detail;
  for (const [pattern, replacement] of REWORDINGS)
    text = text.replace(pattern, (_match, ...groups: string[]) =>
      typeof replacement === 'string' ? replacement : replacement(...groups),
    );
  text = text.replace(/-?\d{1,3}(?:,\d{3}){2,}(?:\.\d+)?/g, shorten);
  return text.replace(`${NO_DEBT} ${NO_DEBT}`, NO_DEBT);
}
