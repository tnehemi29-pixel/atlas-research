import { describe, expect, it } from 'vitest';
import { buildEquityBridge } from './equityBridge';
import { buildDefaultAssumptions, runDcf } from './engine';
import { buildMarketData } from './marketData';
import { deriveHistoricalYears } from './historicals';
import { makeAnnualHistory, makeAnnualPeriod, makeOverview } from '@/lib/testing/financialFixtures';

/**
 * Worked examples, calculated by hand before running the code.
 *
 * Example A: EV 10,000; cash 800; short-term investments 200; equity-method
 * investments 150; debt 2,500; finance leases 300; operating leases 1,000;
 * preferred 400; noncontrolling interest 250.
 *   Default (operating leases excluded):
 *     10,000 + 800 + 200 + 150 - 2,500 - 300 - 400 - 250 = 7,700
 *   Operating leases subtracted: 7,700 - 1,000 = 6,700
 */
const exampleA = {
  cash: 800,
  shortTermInvestments: 200,
  equityMethodInvestments: 150,
  totalDebt: 2_500,
  financeLeaseLiabilities: 300,
  operatingLeaseLiabilities: 1_000,
  preferredStock: 400,
  noncontrollingInterest: 250,
};

describe('buildEquityBridge', () => {
  it('example A: nets every claim, leaving operating leases out by default', () => {
    const bridge = buildEquityBridge(10_000, exampleA);
    expect(bridge.equityValue).toBe(7_700);
    const op = bridge.lines.find((l) => l.key === 'operatingLeaseLiabilities');
    expect(op).toMatchObject({ status: 'excluded', reportedAmount: 1_000, appliedAmount: 0 });
  });

  it('example A: subtracts operating leases when the analyst opts in', () => {
    expect(buildEquityBridge(10_000, exampleA, { subtractOperatingLeases: true }).equityValue).toBe(
      6_700,
    );
  });

  it('the lines add up to the equity value', () => {
    const bridge = buildEquityBridge(10_000, exampleA);
    const total = bridge.lines.reduce((sum, l) => sum + l.appliedAmount, 10_000);
    expect(total).toBe(bridge.equityValue);
  });

  it('example B: optional items that are not reported count as zero but are labelled, never hidden', () => {
    // 5,000 + 500 - 1,000 = 4,500
    const bridge = buildEquityBridge(5_000, { cash: 500, totalDebt: 1_000 });
    expect(bridge.equityValue).toBe(4_500);
    const statuses = Object.fromEntries(bridge.lines.map((l) => [l.key, l.status]));
    expect(statuses).toEqual({
      cash: 'reported',
      shortTermInvestments: 'notReported',
      equityMethodInvestments: 'notReported',
      totalDebt: 'reported',
      financeLeaseLiabilities: 'notReported',
      operatingLeaseLiabilities: 'excluded',
      preferredStock: 'notReported',
      noncontrollingInterest: 'notReported',
    });
  });

  it('a reported zero is "reported", not "not reported"', () => {
    const bridge = buildEquityBridge(5_000, { cash: 500, totalDebt: 1_000, preferredStock: 0 });
    expect(bridge.lines.find((l) => l.key === 'preferredStock')?.status).toBe('reported');
  });

  it('missing cash or debt still blocks the equity value (no silent zero)', () => {
    expect(buildEquityBridge(5_000, { cash: null, totalDebt: 1_000 }).equityValue).toBeNull();
    expect(buildEquityBridge(5_000, { cash: 500, totalDebt: null }).equityValue).toBeNull();
    const line = buildEquityBridge(5_000, { cash: null, totalDebt: 1_000 }).lines[0];
    expect(line?.status).toBe('missingRequired');
  });

  it('a missing enterprise value gives a null equity value', () => {
    expect(buildEquityBridge(null, exampleA).equityValue).toBeNull();
  });

  it('treats a non-finite input as not reported', () => {
    const bridge = buildEquityBridge(5_000, { cash: 500, totalDebt: 1_000, preferredStock: NaN });
    expect(bridge.equityValue).toBe(4_500);
  });
});

describe('runDcf uses the full bridge', () => {
  // 100,000,000 diluted shares in the fixture, so each $100m of claims moves
  // the implied price by exactly $1.00 per share.
  const overview = makeOverview('BRDG');
  const plain = makeAnnualHistory();
  const latest = plain[plain.length - 1]!;
  const withClaims = [
    ...plain.slice(0, -1),
    makeAnnualPeriod(latest.fiscalYear, latest.incomeStatement.revenue!, {
      balanceSheet: {
        noncontrollingInterest: 100_000_000,
        preferredStock: 50_000_000,
        financeLeaseLiabilities: 25_000_000,
        equityMethodInvestments: 75_000_000,
      },
    }),
  ];

  function price(periods: typeof plain) {
    const marketData = buildMarketData(overview, periods);
    return runDcf({
      historicals: deriveHistoricalYears(periods),
      marketData,
      assumptions: buildDefaultAssumptions(marketData),
    });
  }

  it('lowers the implied price by (NCI + preferred + finance leases - equity investments) / shares', () => {
    const base = price(plain);
    const adjusted = price(withClaims);
    expect(base.impliedSharePrice).not.toBeNull();
    // (100 + 50 + 25 - 75) = $100m of net claims / 100m shares = $1.00
    expect(base.impliedSharePrice! - adjusted.impliedSharePrice!).toBeCloseTo(1.0, 10);
    expect(adjusted.equityBridge.equityValue).toBe(adjusted.equityValue);
  });
});
