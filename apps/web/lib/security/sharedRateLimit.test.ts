import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { consumeSharedRateLimit } from './sharedRateLimit';

const BUCKET = 'zz-shared-rl-test';

async function cleanup() {
  await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: `${BUCKET}:` } } });
}

describe('consumeSharedRateLimit (real Postgres)', () => {
  beforeAll(cleanup);
  afterAll(cleanup);

  it('allows up to the limit, then blocks with a retry time', async () => {
    const config = { limit: 3, windowMs: 60_000 };
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consumeSharedRateLimit(BUCKET, 'a', config));
    expect(results.slice(0, 3).every((r) => r.allowed)).toBe(true);
    expect(results[3]?.allowed).toBe(false);
    expect(results[3]?.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('counts concurrent requests exactly once each (no lost updates)', async () => {
    const config = { limit: 5, windowMs: 60_000 };
    const results = await Promise.all(
      Array.from({ length: 12 }, () => consumeSharedRateLimit(BUCKET, 'concurrent', config)),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it('keeps separate keys independent', async () => {
    const config = { limit: 1, windowMs: 60_000 };
    expect((await consumeSharedRateLimit(BUCKET, 'x', config)).allowed).toBe(true);
    expect((await consumeSharedRateLimit(BUCKET, 'y', config)).allowed).toBe(true);
    expect((await consumeSharedRateLimit(BUCKET, 'x', config)).allowed).toBe(false);
  });

  it('starts a fresh window once the old one has expired', async () => {
    const config = { limit: 1, windowMs: 60_000 };
    await consumeSharedRateLimit(BUCKET, 'expiry', config);
    await db.rateLimitBucket.update({
      where: { key: `${BUCKET}:expiry` },
      data: { resetAt: new Date(Date.now() - 1000) },
    });
    expect((await consumeSharedRateLimit(BUCKET, 'expiry', config)).allowed).toBe(true);
  });
});
