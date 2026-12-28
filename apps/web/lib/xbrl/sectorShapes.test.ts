import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FinancialPeriodData } from '@erp/types';
import { normalizeCompanyFacts } from './normalize';
import { toBalanceSheetInput, toCashFlowInput, toIncomeStatementInput } from './persist';
import { validatePeriod } from './validate';
import { buildFacts } from './__fixtures__/buildFacts';
import { assessDcfFit } from '@/lib/valuation/sectorFit';
import type { NormalizedPeriod } from './types';

// The fixtures are real filings from fixed years, so "too old" is judged from
// a fixed date as well.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2025-06-30') });
});
afterAll(() => {
  vi.useRealTimers();
});

/** NormalizedPeriod -> the API shape the valuation code reads. */
function toApi(period: NormalizedPeriod): FinancialPeriodData {
  return {
    fiscalYear: period.fiscalYear,
    fiscalPeriod: period.fiscalPeriod,
    periodType: period.periodType,
    periodStart: period.periodStart?.toISOString().slice(0, 10) ?? null,
    periodEnd: period.periodEnd.toISOString().slice(0, 10),
    filingType: period.filingType,
    filingDate: period.filingDate,
    incomeStatement: toIncomeStatementInput(period),
    balanceSheet: toBalanceSheetInput(period),
    cashFlow: toCashFlowInput(period),
  };
}

const noProfile = { sector: null, industry: null };

// --- Insurer: unclassified balance sheet, no cost of revenue or operating income.
const insurer = buildFacts('Fixture Mutual Insurance Co.', [
  {
    start: '2023-01-01',
    end: '2023-12-31',
    filed: '2024-02-20',
    duration: { Revenues: 50_000, NetIncomeLoss: 4_000, PremiumsEarnedNet: 40_000 },
    instant: { Assets: 300_000, Liabilities: 260_000, StockholdersEquity: 40_000 },
  },
  {
    start: '2024-01-01',
    end: '2024-12-31',
    filed: '2025-02-20',
    duration: { Revenues: 55_000, NetIncomeLoss: 4_500, PremiumsEarnedNet: 44_000 },
    instant: { Assets: 320_000, Liabilities: 276_000, StockholdersEquity: 44_000 },
  },
  {
    start: '2022-01-01',
    end: '2022-12-31',
    filed: '2023-02-20',
    duration: { Revenues: 48_000, NetIncomeLoss: 3_800 },
    instant: { Assets: 290_000, Liabilities: 252_000, StockholdersEquity: 38_000 },
  },
]);

// --- REIT: classified-looking income statement with large depreciation.
const reit = buildFacts('Fixture Warehouse REIT', [
  ...[2022, 2023, 2024].map((y) => ({
    start: `${y}-01-01`,
    end: `${y}-12-31`,
    filed: `${y + 1}-02-15`,
    duration: {
      Revenues: 1_000 + (y - 2022) * 100,
      OperatingIncomeLoss: 400,
      DepreciationDepletionAndAmortization: 350,
      NetCashProvidedByUsedInOperatingActivities: 700,
    },
    instant: { Assets: 20_000, Liabilities: 9_000, StockholdersEquity: 11_000 },
  })),
]);

describe('insurer-shaped filer', () => {
  const periods = normalizeCompanyFacts(insurer).map(toApi);

  it('keeps cost of revenue, operating income and current assets null (not zero)', () => {
    const fy2024 = periods.find((p) => p.fiscalYear === 2024)!;
    expect(fy2024.incomeStatement.revenue).toBe(55_000);
    expect(fy2024.incomeStatement.costOfRevenue).toBeNull();
    expect(fy2024.incomeStatement.operatingIncome).toBeNull();
    expect(fy2024.balanceSheet.totalCurrentAssets).toBeNull();
  });

  it('is flagged as a financial company from statement shape alone', () => {
    const issues = assessDcfFit(noProfile, periods);
    expect(issues.map((i) => i.category)).toEqual(['financialByStatementShape']);
  });

  it('is named an insurer when the profile says so', () => {
    const issues = assessDcfFit(
      { sector: 'Financial Services', industry: 'Insurance - Property & Casualty' },
      periods,
    );
    expect(issues.map((i) => i.category)).toEqual(['insurer']);
    expect(issues[0]?.severity).toBe('WARNING');
  });
});

describe('REIT-shaped filer', () => {
  const periods = normalizeCompanyFacts(reit).map(toApi);

  it('normalizes three annual years', () => {
    expect(periods.filter((p) => p.periodType === 'annual').map((p) => p.fiscalYear)).toEqual([
      2024, 2023, 2022,
    ]);
  });

  it('is flagged as a REIT from the industry text', () => {
    expect(
      assessDcfFit({ sector: 'Real Estate', industry: 'REIT - Industrial' }, periods).map(
        (i) => i.category,
      ),
    ).toEqual(['reit']);
  });

  it('is not flagged from statement shape alone (it reports operating income)', () => {
    expect(assessDcfFit(noProfile, periods)).toEqual([]);
  });
});

describe('bank profile', () => {
  it.each(['Banks - Regional', 'Banks—Diversified', 'Credit Services', 'Capital Markets'])(
    '%s is flagged as a bank',
    (industry) => {
      expect(assessDcfFit({ sector: 'Financial Services', industry }, [])[0]?.category).toBe(
        'bank',
      );
    },
  );

  it('an ordinary industrial company is not flagged', () => {
    expect(assessDcfFit({ sector: 'Industrials', industry: 'Specialty Machinery' }, [])).toEqual(
      [],
    );
  });
});

describe('off-calendar and 52/53-week fiscal years', () => {
  // Retailer-style year ending late January, and a "Saturday nearest
  // December 31" filer whose FY2021 ended on 2022-01-01.
  const retailer = buildFacts('Fixture Retail', [
    { start: '2023-01-29', end: '2024-02-03', filed: '2024-03-20', duration: { Revenues: 1 } }, // 53 weeks
    { start: '2024-02-04', end: '2025-02-01', filed: '2025-03-20', duration: { Revenues: 2 } }, // 52 weeks
  ]);
  const nearestSaturday = buildFacts('Fixture Chips', [
    { start: '2021-01-03', end: '2022-01-01', filed: '2022-02-20', duration: { Revenues: 10 } },
    { start: '2022-01-02', end: '2022-12-31', filed: '2023-02-20', duration: { Revenues: 20 } },
    { start: '2023-01-01', end: '2023-12-30', filed: '2024-02-20', duration: { Revenues: 30 } },
  ]);

  it('treats 364- and 371-day years as annual, labelled by the end date year', () => {
    const years = normalizeCompanyFacts(retailer)
      .filter((p) => p.periodType === 'annual')
      .map((p) => [p.fiscalYear, p.incomeStatement.revenue]);
    expect(years).toEqual([
      [2025, 2],
      [2024, 1],
    ]);
  });

  it('labels a year ending in the first week of January as the prior year, so years do not collide', () => {
    const years = normalizeCompanyFacts(nearestSaturday)
      .filter((p) => p.periodType === 'annual')
      .map((p) => [p.fiscalYear, p.incomeStatement.revenue]);
    expect(years).toEqual([
      [2023, 30],
      [2022, 20],
      [2021, 10],
    ]);
  });
});

describe('recent IPO (short history)', () => {
  const ipo = buildFacts('Fixture Newco', [
    {
      start: '2023-01-01',
      end: '2023-12-31',
      form: 'S-1',
      filed: '2024-05-01',
      duration: { Revenues: 100, OperatingIncomeLoss: -20 },
    },
    {
      start: '2024-01-01',
      end: '2024-12-31',
      filed: '2025-03-01',
      duration: { Revenues: 160, OperatingIncomeLoss: -5 },
    },
  ]);

  it('keeps registration-statement history and flags the short history', () => {
    const periods = normalizeCompanyFacts(ipo).map(toApi);
    expect(periods.map((p) => p.fiscalYear)).toEqual([2024, 2023]);
    const issues = assessDcfFit({ sector: 'Technology', industry: 'Software' }, periods);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ category: 'shortHistory', severity: 'WARNING' });
    expect(issues[0]?.message).toContain('Only 2 years');
  });
});

describe('balance equation with noncontrolling interest', () => {
  const withNci = (tags: Record<string, number>) =>
    normalizeCompanyFacts(
      buildFacts('Fixture Holdings', [
        {
          start: '2024-01-01',
          end: '2024-12-31',
          filed: '2025-02-15',
          duration: { Revenues: 1 },
          instant: tags,
        },
      ]),
    )[0]!;

  it('adds minority interest to parent-only equity before checking A = L + E', () => {
    // 1,000 = 600 + 350 + 50
    const period = withNci({
      Assets: 1_000,
      Liabilities: 600,
      StockholdersEquity: 350,
      MinorityInterest: 50,
    });
    expect(validatePeriod(period).filter((i) => i.field === 'totalAssets')).toEqual([]);
  });

  it('does not add it twice when equity already includes it', () => {
    const period = withNci({
      Assets: 1_000,
      Liabilities: 600,
      StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest: 400,
      MinorityInterest: 50,
    });
    expect(validatePeriod(period).filter((i) => i.field === 'totalAssets')).toEqual([]);
  });

  it('still warns when the equation genuinely does not hold', () => {
    const period = withNci({ Assets: 1_000, Liabilities: 600, StockholdersEquity: 350 });
    expect(validatePeriod(period).filter((i) => i.field === 'totalAssets')).toHaveLength(1);
  });
});

describe('plan acceptance: existing Apple- and JPMorgan-shaped fixtures', () => {
  it('flags the bank-shaped filer from statement shape alone and leaves the Apple-shaped one alone', async () => {
    const { appleShapedFacts } = await import('./__fixtures__/appleShaped');
    const { jpMorganShapedFacts } = await import('./__fixtures__/jpMorganShaped');
    const apple = normalizeCompanyFacts(appleShapedFacts).map(toApi);
    const bank = normalizeCompanyFacts(jpMorganShapedFacts).map(toApi);
    expect(assessDcfFit(noProfile, apple).filter((i) => i.category !== 'shortHistory')).toEqual([]);
    expect(assessDcfFit(noProfile, bank).map((i) => i.category)).toContain(
      'financialByStatementShape',
    );
  });
});
