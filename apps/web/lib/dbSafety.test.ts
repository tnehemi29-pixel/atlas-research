import { describe, expect, it, vi } from 'vitest';
import { assertSafeTestDatabase, checkDatabaseSafety, DB_SAFETY_OVERRIDE_ENV_VAR, type RawQueryClient } from './dbSafety';

/**
 * These tests exercise the safety-guard LOGIC directly — never a real
 * connection to anything unsafe. `checkDatabaseSafety` is pure (no I/O), and
 * `assertSafeTestDatabase` is exercised here against a fully fake
 * `RawQueryClient` whose `$queryRawUnsafe` just returns canned data — this
 * lets us prove the guard actually refuses what a real production database
 * would report, without ever opening a connection to one.
 */

function fakeClient(response: unknown): RawQueryClient {
  return { $queryRawUnsafe: vi.fn().mockResolvedValue(response) };
}

describe('checkDatabaseSafety (pure decision logic)', () => {
  it('allows the exact allowlisted local test database name', () => {
    expect(checkDatabaseSafety('erp_dev', 'postgresql://erp:pw@localhost:5432/erp_dev')).toEqual({ safe: true });
  });

  it('allows the allowlisted name even with no connection URL provided', () => {
    expect(checkDatabaseSafety('erp_dev', undefined).safe).toBe(true);
  });

  it('refuses a real-looking production database name', () => {
    const result = checkDatabaseSafety('neondb', 'postgresql://neondb_owner:pw@some-project-pooler.us-east-2.aws.neon.tech/neondb');
    expect(result.safe).toBe(false);
    expect(result.reason).toContain('not on the explicit test-database allowlist');
  });

  it('refuses when the database name cannot be determined at all', () => {
    expect(checkDatabaseSafety(null, undefined).safe).toBe(false);
    expect(checkDatabaseSafety(undefined, undefined).safe).toBe(false);
    expect(checkDatabaseSafety('', undefined).safe).toBe(false);
  });

  it('refuses an allowlisted-looking name if the URL matches a known managed-cloud-Postgres host, even though the name alone would pass', () => {
    // Defense in depth: someone could theoretically rename a cloud database
    // to "erp_dev" — the host pattern check must still catch it.
    const result = checkDatabaseSafety('erp_dev', 'postgresql://user:pw@some-project.neon.tech/erp_dev');
    expect(result.safe).toBe(false);
    expect(result.reason).toContain('managed-cloud-Postgres host pattern');
  });

  it('refuses an unrecognized local-sounding name that is simply not on the allowlist', () => {
    expect(checkDatabaseSafety('postgres', 'postgresql://postgres:pw@localhost:5432/postgres').safe).toBe(false);
  });
});

describe('assertSafeTestDatabase (against a fully fake client — no real connections)', () => {
  it('resolves without throwing for a safe database', async () => {
    const client = fakeClient([{ current_database: 'erp_dev' }]);
    await expect(assertSafeTestDatabase(client, 'test-client', 'postgresql://erp:pw@localhost:5432/erp_dev')).resolves.toBeUndefined();
  });

  it('throws for a database that reports itself as the real production name', async () => {
    const client = fakeClient([{ current_database: 'neondb' }]);
    await expect(
      assertSafeTestDatabase(client, 'test-client', 'postgresql://neondb_owner:pw@some-project-pooler.us-east-2.aws.neon.tech/neondb'),
    ).rejects.toThrow(/Refusing to let "test-client" run under the test suite/);
  });

  it('throws when the identity query itself fails (fails closed, not open)', async () => {
    const client: RawQueryClient = { $queryRawUnsafe: vi.fn().mockRejectedValue(new Error('connection refused')) };
    await expect(assertSafeTestDatabase(client, 'test-client', undefined)).rejects.toThrow(/could not verify which database/);
  });

  it('throws when the query returns no rows at all', async () => {
    const client = fakeClient([]);
    await expect(assertSafeTestDatabase(client, 'test-client', undefined)).rejects.toThrow(/Refusing to let "test-client"/);
  });

  it('honors the explicit override env var, bypassing the check entirely', async () => {
    const client = fakeClient([{ current_database: 'neondb' }]);
    const previous = process.env[DB_SAFETY_OVERRIDE_ENV_VAR];
    process.env[DB_SAFETY_OVERRIDE_ENV_VAR] = '1';
    try {
      await expect(assertSafeTestDatabase(client, 'test-client', 'postgresql://x@some.neon.tech/neondb')).resolves.toBeUndefined();
      expect(client.$queryRawUnsafe).not.toHaveBeenCalled(); // never even queries once overridden
    } finally {
      if (previous === undefined) delete process.env[DB_SAFETY_OVERRIDE_ENV_VAR];
      else process.env[DB_SAFETY_OVERRIDE_ENV_VAR] = previous;
    }
  });
});
