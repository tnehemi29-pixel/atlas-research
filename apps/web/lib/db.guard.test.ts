import { PrismaClient } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTestSafetyGuard } from './db';

/**
 * End-to-end proof that lib/db.ts's actual Prisma Client Extension wiring
 * blocks queries — not just the standalone dbSafety.ts logic. The
 * connection underneath is ALWAYS the real local erp_dev database (never
 * production); only the identity check's response is mocked, so a "this
 * looks like production" scenario can be exercised safely — if the guard
 * had a bug and let the query through anyway, it would still only touch
 * the local erp_dev database, never anything unsafe.
 */

const LOCAL_URL = 'postgresql://erp:erp_dev_password@localhost:5432/erp_dev';

describe('withTestSafetyGuard (real Prisma Client Extension, real local connection)', () => {
  const client = new PrismaClient({ datasources: { db: { url: LOCAL_URL } } });

  afterEach(async () => {
    vi.restoreAllMocks();
    await client.$disconnect();
  });

  it('passes real queries through untouched when the database genuinely is erp_dev', async () => {
    const guarded = withTestSafetyGuard(client, 'test-guarded-safe', LOCAL_URL);
    // A harmless read — proves the extension forwards real operations once verified.
    const count = await guarded.company.count({ where: { ticker: '__db_guard_test_probe__' } });
    expect(count).toBe(0);
  });

  it('blocks every query when the identity check reports a production-looking database, before any real query executes', async () => {
    const spy = vi
      .spyOn(client, '$queryRawUnsafe')
      .mockResolvedValue([{ current_database: 'neondb' }]);
    const guarded = withTestSafetyGuard(
      client,
      'test-guarded-unsafe',
      'postgresql://x@some-project.neon.tech/neondb',
    );

    await expect(guarded.company.count({ where: {} })).rejects.toThrow(
      /Refusing to let "test-guarded-unsafe" run under the test suite/,
    );
    expect(spy).toHaveBeenCalledTimes(1); // the identity check itself — via the raw client, not re-intercepted
  });

  it('memoizes the check — a second blocked call does not re-query the database identity', async () => {
    const spy = vi
      .spyOn(client, '$queryRawUnsafe')
      .mockResolvedValue([{ current_database: 'neondb' }]);
    const guarded = withTestSafetyGuard(
      client,
      'test-guarded-memo',
      'postgresql://x@some-project.neon.tech/neondb',
    );

    await expect(guarded.company.count({ where: {} })).rejects.toThrow();
    await expect(guarded.company.findMany()).rejects.toThrow();
    expect(spy).toHaveBeenCalledTimes(1); // still just once, even after a second operation
  });

  it('is a no-op (returns the exact same client) outside of Vitest', () => {
    const previous = process.env.VITEST;
    delete process.env.VITEST;
    try {
      const result = withTestSafetyGuard(client, 'test-no-vitest', LOCAL_URL);
      expect(result).toBe(client); // identity, not just equivalent — proves it short-circuits entirely
    } finally {
      process.env.VITEST = previous;
    }
  });
});
