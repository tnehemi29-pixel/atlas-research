/** Mutual funds, ETFs and closed-end funds. They share a sector label with
 * banks and asset managers but file no company financials, so they are never
 * useful peers. Five-letter tickers ending in X are reserved for mutual
 * funds. */
export function isFund(company: {
  ticker: string;
  name: string | null;
  industry?: string | null;
}): boolean {
  return (
    /^[A-Z]{4}X$/.test(company.ticker) ||
    /\b(funds?|etfs?)\b/i.test(company.name ?? '') ||
    /^asset management - (bonds|income|global|leveraged|cryptocurrency)$/i.test(
      company.industry ?? '',
    )
  );
}
