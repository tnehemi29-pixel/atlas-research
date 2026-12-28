import { readField, type ExtractedValue, type NormalizedPeriod } from './types';

/**
 * Figures no single tag gives reliably. Checked against the filings of about
 * 400 of the largest US filers; the examples name the companies that showed
 * each case. Every rule only combines reported numbers, never estimates one.
 */

type Bucket = 'incomeStatement' | 'balanceSheet';

const value = (period: NormalizedPeriod, field: string): number | null =>
  period.sources[field]?.value ?? null;

/** Stores a figure with the tags it was built from, so it stays traceable. */
function set(
  period: NormalizedPeriod,
  bucket: Bucket,
  field: string,
  amount: number,
  from: string[],
) {
  const sources = from
    .map((name) => period.sources[name])
    .filter((source): source is ExtractedValue => source !== undefined);
  const first = sources[0];
  if (!first) return;
  period[bucket][field] = amount;
  period.sources[field] = {
    value: amount,
    tag: [...new Set(sources.map((source) => source.tag))].join(' + '),
    filing: first.filing,
  };
}

/** Republic Services tags revenue before eliminating sales between its own
 * divisions as `Revenues`; its contract revenue is the reported total. */
const GROSS_REVENUES_FILERS = new Set([1060391]);

/**
 * Total revenue. "Revenue from contracts with customers" is the whole top line
 * for most companies but only a slice for insurers, lessors, banks and
 * utilities (Humana: $5.8B of $129.7B), which also tag the total.
 */
export function deriveRevenue(period: NormalizedPeriod, cik: number): void {
  const contract = value(period, 'revenue');
  const totals = ['totalRevenues', 'revenuesNetOfInterest'].filter(
    (field) => value(period, field) !== null,
  );

  if (contract === null) {
    const total = totals[0];
    if (total) {
      set(period, 'incomeStatement', 'revenue', value(period, total)!, [total]);
      return;
    }
    // Banks that tag only the two halves (Truist, Fifth Third).
    const interest = value(period, 'netInterestIncome');
    const other = value(period, 'noninterestIncome');
    if (interest !== null && other !== null)
      set(period, 'incomeStatement', 'revenue', interest + other, [
        'netInterestIncome',
        'noninterestIncome',
      ]);
    return;
  }
  if (totals.length === 0 || GROSS_REVENUES_FILERS.has(cik)) return;

  // The statement's own arithmetic settles it when it can.
  const costs = value(period, 'costsAndExpenses');
  const operatingIncome = value(period, 'operatingIncome');
  const cogs = value(period, 'costOfRevenue');
  const grossProfit = value(period, 'grossProfit');
  const implied =
    costs !== null && operatingIncome !== null
      ? costs + operatingIncome
      : cogs !== null && grossProfit !== null
        ? cogs + grossProfit
        : null;
  const candidates = ['revenue', ...totals];
  const gap = (field: string) => Math.abs(value(period, field)! - (implied ?? 0));
  const byArithmetic =
    implied === null
      ? undefined
      : candidates.find(
          (field) =>
            gap(field) <= Math.abs(implied) * 0.005 &&
            candidates.every((other) => gap(field) <= gap(other)),
        );
  const best =
    byArithmetic ??
    candidates.reduce((a, b) => (value(period, b)! > value(period, a)! * 1.02 ? b : a));
  if (best !== 'revenue') set(period, 'incomeStatement', 'revenue', value(period, best)!, [best]);
}

/** Current debt: the reported total, or short-term borrowings plus the part of
 * long-term debt due within a year. */
function currentDebt(period: NormalizedPeriod): { amount: number; from: string[] } | null {
  const total = value(period, 'shortTermDebt');
  const maturingField =
    value(period, 'longTermDebtCurrent') !== null
      ? 'longTermDebtCurrent'
      : 'longTermDebtAndLeasesCurrent';
  const maturing = value(period, maturingField);
  const borrowings = value(period, 'shortTermBorrowings');
  const paper = value(period, 'commercialPaper');

  if (total !== null) {
    // Chevron's tagged total is before the part it refinanced long term; its
    // balance sheet shows the smaller figure.
    if (borrowings !== null && maturing !== null && total > (borrowings + maturing) * 1.02)
      return { amount: borrowings, from: ['shortTermBorrowings'] };
    return { amount: total, from: ['shortTermDebt'] };
  }

  const shortField = borrowings !== null ? 'shortTermBorrowings' : 'commercialPaper';
  const short = borrowings ?? paper;
  if (short === null) return maturing === null ? null : { amount: maturing, from: [maturingField] };
  if (maturing === null) return { amount: short, from: [shortField] };

  // Some filers' "short-term borrowings" already include the maturing part
  // (IBM, Applied Materials, Analog Devices); adding it would count it twice.
  const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= b * tolerance;
  const alreadyIncluded =
    borrowings !== null &&
    maturing > 0 &&
    ((borrowings >= maturing && near(borrowings, maturing, 0.1)) ||
      (paper !== null && paper > 0 && near(borrowings, paper + maturing, 0.01)));
  if (alreadyIncluded) return { amount: short, from: [shortField] };
  return { amount: short + maturing, from: [shortField, maturingField] };
}

/** Long-term debt without the part due within a year. */
function noncurrentDebt(
  period: NormalizedPeriod,
  current: number,
): { amount: number; from: string[] } | null {
  const noncurrent = value(period, 'longTermDebt');
  if (noncurrent !== null) return { amount: noncurrent, from: ['longTermDebt'] };

  const withLeases = value(period, 'longTermDebtAndLeases');
  if (withLeases !== null) {
    // The valuation subtracts finance leases on their own line.
    const leases = value(period, 'financeLeaseLiabilityNoncurrent') ?? 0;
    return {
      amount: leases < withLeases / 2 ? withLeases - leases : withLeases,
      from: ['longTermDebtAndLeases'],
    };
  }

  const maturing =
    value(period, 'longTermDebtCurrent') ?? value(period, 'longTermDebtAndLeasesCurrent') ?? 0;
  for (const field of ['longTermDebtTotal', 'longTermDebtAndLeasesTotal']) {
    const total = value(period, field);
    if (total !== null) return { amount: Math.max(total - maturing, 0), from: [field] };
  }

  if (value(period, 'longTermNotes') !== null)
    return { amount: value(period, 'longTermNotes')!, from: ['longTermNotes'] };

  const allDebt = value(period, 'allDebt');
  return allDebt === null ? null : { amount: Math.max(allDebt - current, 0), from: ['allDebt'] };
}

export function deriveDebt(period: NormalizedPeriod): void {
  let current = currentDebt(period);
  const noncurrent = noncurrentDebt(period, current?.amount ?? 0);

  // Waters tags the total and the noncurrent part, but not the rest.
  const total = value(period, 'longTermDebtTotal');
  const plain = value(period, 'longTermDebt');
  if (!current?.amount && total !== null && plain !== null && total > plain)
    current = { amount: total - plain, from: ['longTermDebtTotal'] };

  if (current) set(period, 'balanceSheet', 'shortTermDebt', current.amount, current.from);
  if (noncurrent) set(period, 'balanceSheet', 'longTermDebt', noncurrent.amount, noncurrent.from);
}

/** A few filings report interest expense with a minus sign (Disney's 10-K).
 * It is a cost either way; a negative one would imply a negative borrowing rate. */
export function deriveInterestExpense(period: NormalizedPeriod): void {
  const interest = readField(period.incomeStatement, 'interestExpense');
  if (interest !== null && interest < 0)
    set(period, 'incomeStatement', 'interestExpense', -interest, ['interestExpense']);
}

/** The cash total the cash-flow statement ends on includes cash in businesses
 * held for sale (Cigna, Arthur J. Gallagher). A smaller figure under that tag
 * is only the held-for-sale part (Johnson & Johnson), so it is not used. */
export function deriveCashTotal(period: NormalizedPeriod): void {
  const all = value(period, 'cashIncludingRestrictedAndHeldForSale');
  const plain = value(period, 'cashIncludingRestricted');
  if (all !== null && (plain === null || all > plain))
    set(period, 'balanceSheet', 'cashIncludingRestricted', all, [
      'cashIncludingRestrictedAndHeldForSale',
    ]);
}
