import { describe, expect, it } from 'vitest';
import { mergeCompanyFacts, type SecCompanyFacts } from '@/lib/providers/secEdgar';
import { normalizeCompanyFacts } from './normalize';

/** Figures are the filers' own, in $M. */
const filing = { form: '10-K', filed: '2026-02-20', accn: 'a-1' };
const flow = (val: number, over: object = {}) => ({
  units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val, ...filing, ...over }] },
});
const balance = (val: number) => ({ units: { USD: [{ end: '2025-12-31', val, ...filing }] } });
const company = (gaap: object, cik = 1) =>
  ({ cik, entityName: 'T', facts: { 'us-gaap': gaap } }) as unknown as SecCompanyFacts;
const latest = (gaap: object, cik?: number) =>
  normalizeCompanyFacts(company({ NetIncomeLoss: flow(1), ...gaap }, cik))[0]!;
const debt = (gaap: object) => {
  const { shortTermDebt, longTermDebt } = latest(gaap).balanceSheet;
  return [shortTermDebt, longTermDebt];
};

describe('revenue', () => {
  const contract = 'RevenueFromContractWithCustomerExcludingAssessedTax';
  const revenue = (gaap: object, cik?: number) => latest(gaap, cik).incomeStatement.revenue;

  it('uses the total when contract revenue is only a slice (Humana)', () => {
    expect(revenue({ [contract]: flow(5833), Revenues: flow(129664) })).toBe(129664);
  });
  it('picks the figure the statement adds up to (Williams)', () => {
    expect(
      revenue({
        [contract]: flow(14899),
        Revenues: flow(11950),
        CostsAndExpenses: flow(7950),
        OperatingIncomeLoss: flow(4000),
      }),
    ).toBe(11950);
  });
  it('adds the two halves for a bank that tags no total (Truist)', () => {
    expect(revenue({ InterestIncomeExpenseNet: flow(14423), NoninterestIncome: flow(5896) })).toBe(
      20319,
    );
  });
  it('keeps contract revenue where the total is before eliminations (Republic Services)', () => {
    expect(revenue({ [contract]: flow(16591), Revenues: flow(19027) }, 1060391)).toBe(16591);
  });
});

describe('debt', () => {
  it('counts long-term debt tagged together with leases (Comcast)', () => {
    expect(
      debt({ DebtCurrent: balance(5958), LongTermDebtAndCapitalLeaseObligations: balance(92979) }),
    ).toEqual([5958, 92979]);
  });
  it('leaves finance leases to their own line', () => {
    expect(
      debt({
        LongTermDebtAndCapitalLeaseObligations: balance(4688),
        FinanceLeaseLiabilityNoncurrent: balance(1896),
      }),
    ).toEqual([null, 2792]);
  });
  it('adds maturing debt to separate short-term borrowings (Linde)', () => {
    expect(
      debt({
        ShortTermBorrowings: balance(4510),
        CommercialPaper: balance(4226),
        LongTermDebtCurrent: balance(1796),
        LongTermDebtNoncurrent: balance(20683),
      }),
    ).toEqual([6306, 20683]);
  });
  it('does not count maturing debt twice (IBM, Analog Devices)', () => {
    expect(
      debt({
        ShortTermBorrowings: balance(6424),
        LongTermDebtAndCapitalLeaseObligationsCurrent: balance(6424),
        LongTermDebtNoncurrent: balance(54836),
      }),
    ).toEqual([6424, 54836]);
    expect(
      debt({
        ShortTermBorrowings: balance(1681),
        CommercialPaper: balance(340),
        LongTermDebtCurrent: balance(1343),
        LongTermDebtNoncurrent: balance(9744),
      }),
    ).toEqual([1681, 9744]);
  });
  it('takes the current part out of a total (Exelon)', () => {
    expect(debt({ LongTermDebt: balance(49428), LongTermDebtCurrent: balance(1665) })).toEqual([
      1665, 47763,
    ]);
  });
  it('stays unknown when no debt is tagged (Palantir)', () => {
    expect(debt({})).toEqual([null, null]);
  });
});

describe('dates that are not reported fiscal years', () => {
  it('ignores year-long figures in a quarterly report (Amazon, Comfort Systems)', () => {
    const periods = normalizeCompanyFacts(
      company({
        Revenues: {
          units: {
            USD: [
              { start: '2025-01-01', end: '2025-12-31', val: 9102, ...filing },
              {
                start: '2025-01-01',
                end: '2025-12-31',
                val: 1831,
                form: '10-Q',
                filed: '2026-04-23',
              },
              {
                start: '2025-10-01',
                end: '2026-09-30',
                val: 9999,
                form: '10-Q',
                filed: '2026-10-22',
              },
            ],
          },
        },
      }),
    ).filter((p) => p.periodType === 'annual');
    expect(periods.map((p) => [p.fiscalYear, p.incomeStatement.revenue])).toEqual([[2025, 9102]]);
  });
  it('ignores a period that ends after its filing date (Nucor)', () => {
    const period = latest({
      DefinedBenefitPlanUltimateHealthCareCostTrendRate: flow(0.045, {
        start: '2027-01-01',
        end: '2027-12-31',
        filed: '2011-02-28',
      }),
    });
    expect(period.fiscalYear).toBe(2025);
  });
});

it('reads interest expense filed with a minus sign as a cost (Disney)', () => {
  expect(latest({ InterestExpense: flow(-1906) }).incomeStatement.interestExpense).toBe(1906);
});

it('joins the filings from before and after a new parent company (ExxonMobil)', () => {
  const quarter = { start: '2026-07-01', end: '2026-09-30', form: '10-Q', filed: '2026-11-02' };
  const merged = mergeCompanyFacts(
    company({ Revenues: flow(80, quarter) }, 2),
    company({ Revenues: flow(320) }, 1),
  );
  expect(
    normalizeCompanyFacts(merged).map((p) => [p.periodType, p.incomeStatement.revenue]),
  ).toEqual([
    ['quarterly', 80],
    ['annual', 320],
  ]);
});
