import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/requireUser', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/requireUser')>()),
  requireUser: vi.fn(async () => ({ id: 'u-guard-test', email: 'tester@example.test' })),
}));
vi.mock('@/lib/db', () => ({ db: {} }));

import { guardAiRoute } from './sharedRateLimit';
import * as shared from './sharedRateLimit';

describe('guardAiRoute scope', () => {
  afterEach(() => {
    delete process.env.ENTERPRISE_AI_EMAILS;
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
    // The database is mocked out, so the shared rate limit fails closed
    // (429). Reaching that step proves the allowlist did not refuse it.
    const result = await guardAiRoute(undefined, undefined, 'retail');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).not.toBe(403);
    expect(shared).toBeDefined();
  });
});
