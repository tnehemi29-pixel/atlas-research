import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/requireUser', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/requireUser')>()),
  requireUser: vi.fn(async () => ({ id: 'u-guard-test', email: 'tester@example.test' })),
}));
const queryRaw = vi.fn();
vi.mock('@/lib/db', () => ({ db: { $queryRaw: (...args: unknown[]) => queryRaw(...args) } }));

import { guardAiRoute } from './sharedRateLimit';
import * as shared from './sharedRateLimit';

describe('guardAiRoute scope', () => {
  afterEach(() => {
    delete process.env.ENTERPRISE_AI_EMAILS;
    queryRaw.mockReset();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('refuses Enterprise AI with 403 when the user is not on the allowlist', async () => {
    process.env.ENTERPRISE_AI_EMAILS = 'owner@example.test';
    const result = await guardAiRoute();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
      expect((await result.response.json()).code).toBe('AI_NOT_ENABLED');
    }
  });

  it('refuses Enterprise AI when the allowlist is unset', async () => {
    const result = await guardAiRoute();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it('does not apply the Enterprise allowlist to the Retail assistant', async () => {
    queryRaw.mockRejectedValue(new Error('no database'));
    // The database query fails, so the shared rate limit fails closed
    // (429). Reaching that step proves the allowlist did not refuse it.
    const result = await guardAiRoute(undefined, undefined, 'retail');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).not.toBe(403);
    expect(shared).toBeDefined();
  });

  it('opens Enterprise AI to everyone under * and enforces the daily cap', async () => {
    process.env.ENTERPRISE_AI_EMAILS = '*';
    vi.stubEnv('ENTERPRISE_AI_DAILY_LIMIT', '3');
    const later = new Date(Date.now() + 60_000);
    // Hourly bucket at 1, daily bucket at 3: allowed.
    queryRaw
      .mockResolvedValueOnce([{ count: 1, resetAt: later }])
      .mockResolvedValueOnce([{ count: 3, resetAt: later }]);
    expect((await guardAiRoute()).ok).toBe(true);
    // Daily bucket at 4: refused with 429.
    queryRaw
      .mockResolvedValueOnce([{ count: 2, resetAt: later }])
      .mockResolvedValueOnce([{ count: 4, resetAt: later }]);
    const refused = await guardAiRoute();
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.response.status).toBe(429);
  });

  it('does not apply the daily cap to listed emails', async () => {
    process.env.ENTERPRISE_AI_EMAILS = 'tester@example.test, *';
    queryRaw.mockResolvedValueOnce([{ count: 1, resetAt: new Date(Date.now() + 60_000) }]);
    expect((await guardAiRoute()).ok).toBe(true);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });
});
