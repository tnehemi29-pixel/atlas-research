import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { MAX_COST_OF_DEBT_SOURCE_LENGTH } from '@/lib/valuation/costOfDebtAssumption';
import {
  InvalidCostOfDebtOverrideError,
  clearCostOfDebtOverride,
  getCostOfDebtAssumption,
  getCostOfDebtOverride,
  saveCostOfDebtOverride,
} from './valuationOverrideService';

// Real LOCAL test database only — lib/dbSafety.ts refuses to run this file
// against anything else. Separate from valuationOverrideService.test.ts so
// the pre-existing rate-only tests there stay exactly as they were.
const TICKER = 'ZZVOS2';

async function cleanup() {
  await db.company.deleteMany({ where: { ticker: TICKER } });
}

describe('cost-of-debt override source', () => {
  beforeAll(cleanup);
  afterAll(cleanup);
  afterEach(cleanup);

  async function seedCompany() {
    await db.company.create({ data: { ticker: TICKER, name: 'Source Test Co.' } });
  }

  it('saves the rate together with its source, and both reload', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045, 'FY2025 10-K debt footnote');

    expect(await getCostOfDebtAssumption(TICKER)).toEqual({
      costOfDebtOverride: 0.045,
      costOfDebtOverrideSource: 'FY2025 10-K debt footnote',
    });
    expect(await getCostOfDebtOverride(TICKER)).toBe(0.045); // pre-existing accessor unchanged
  });

  it('trims the source', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045, '  Annual report, note 9  ');
    expect((await getCostOfDebtAssumption(TICKER))?.costOfDebtOverrideSource).toBe(
      'Annual report, note 9',
    );
  });

  it('a rate saved without a source stores null — never a default', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045);
    expect(await getCostOfDebtAssumption(TICKER)).toEqual({
      costOfDebtOverride: 0.045,
      costOfDebtOverrideSource: null,
    });

    await saveCostOfDebtOverride(TICKER, 0.05, '   ');
    expect((await getCostOfDebtAssumption(TICKER))?.costOfDebtOverrideSource).toBeNull();
  });

  it('re-saving a new rate without a source clears the earlier source rather than leaving one that described a different number', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045, 'Old source');
    await saveCostOfDebtOverride(TICKER, 0.06);
    expect(await getCostOfDebtAssumption(TICKER)).toEqual({
      costOfDebtOverride: 0.06,
      costOfDebtOverrideSource: null,
    });
  });

  it('clearing the override also clears the source', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045, 'A source');
    await clearCostOfDebtOverride(TICKER);

    expect(await getCostOfDebtAssumption(TICKER)).toBeNull();
    const row = await db.company.findUnique({
      where: { ticker: TICKER },
      select: { costOfDebtOverride: true, costOfDebtOverrideSource: true },
    });
    expect(row).toEqual({ costOfDebtOverride: null, costOfDebtOverrideSource: null });
  });

  it('returns null when no override was ever saved', async () => {
    await seedCompany();
    expect(await getCostOfDebtAssumption(TICKER)).toBeNull();
  });

  it('rejects an invalid rate and leaves any saved rate + source untouched', async () => {
    await seedCompany();
    await saveCostOfDebtOverride(TICKER, 0.045, 'Keep me');
    await expect(saveCostOfDebtOverride(TICKER, 6.5, 'New source')).rejects.toThrow(
      InvalidCostOfDebtOverrideError,
    );
    expect(await getCostOfDebtAssumption(TICKER)).toEqual({
      costOfDebtOverride: 0.045,
      costOfDebtOverrideSource: 'Keep me',
    });
  });

  it('rejects a non-string or over-long source', async () => {
    await seedCompany();
    await expect(saveCostOfDebtOverride(TICKER, 0.045, 42)).rejects.toThrow(
      InvalidCostOfDebtOverrideError,
    );
    await expect(
      saveCostOfDebtOverride(TICKER, 0.045, 'x'.repeat(MAX_COST_OF_DEBT_SOURCE_LENGTH + 1)),
    ).rejects.toThrow(InvalidCostOfDebtOverrideError);
    expect(await getCostOfDebtAssumption(TICKER)).toBeNull();
  });
});
