import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { ensureCompanyByTicker } from './companyService';

/**
 * Integration test against the real local Postgres — concurrency-safety of
 * ensureCompanyByTicker's find-then-create is a claim about actual rows
 * under real contention, not something a mock can verify.
 */

const TICKER = 'ZZCORACE';

async function cleanup() {
  await db.company.deleteMany({ where: { ticker: TICKER } });
}

describe('companyService', () => {
  beforeAll(cleanup);
  afterAll(cleanup);

  it('creates a bare-identity company for a new ticker', async () => {
    const company = await ensureCompanyByTicker(TICKER, 'ZZCORACE Inc.');
    expect(company.ticker).toBe(TICKER);
    expect(company.name).toBe('ZZCORACE Inc.');
  });

  it('returns the same row for an already-existing ticker', async () => {
    const first = await ensureCompanyByTicker(TICKER);
    const second = await ensureCompanyByTicker(TICKER);
    expect(second.id).toBe(first.id);
  });

  it('genuinely concurrent calls for the same brand-new ticker never raise — every caller gets the same row', async () => {
    await cleanup();

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => ensureCompanyByTicker(TICKER)),
    );

    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    const ids = new Set(
      results
        .filter(
          (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof ensureCompanyByTicker>>> =>
            r.status === 'fulfilled',
        )
        .map((r) => r.value.id),
    );
    expect(ids.size).toBe(1);

    const count = await db.company.count({ where: { ticker: TICKER } });
    expect(count).toBe(1);
  });
});
