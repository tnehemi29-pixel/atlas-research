import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({
  db: { aiUsage: { aggregate: vi.fn(), create: vi.fn(), findMany: vi.fn() } },
}));

import { db } from '@/lib/db';
import { AiQuotaError } from './aiErrors';
import { assertWithinDailyBudget, recordAiUsage, summarizeAiUsage } from './usage';

const agg = (count: number, input: number, output: number) =>
  ({ _count: { _all: count }, _sum: { inputTokens: input, outputTokens: output } }) as never;
const cfg = { provider: 'groq' as const, dailyRequests: 10, dailyTokens: 1000 };

describe('assertWithinDailyBudget', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('allows calls under both limits and ignores budget refusals in the count', async () => {
    vi.mocked(db.aiUsage.aggregate).mockResolvedValue(agg(9, 300, 200));
    await expect(assertWithinDailyBudget(cfg, 400)).resolves.toBeUndefined();
    const where = vi.mocked(db.aiUsage.aggregate).mock.calls[0]![0]!.where as Record<
      string,
      unknown
    >;
    expect(where).toMatchObject({ provider: 'groq', outcome: { not: 'budget' } });
  });

  it('refuses the request that would exceed the request limit', async () => {
    vi.mocked(db.aiUsage.aggregate).mockResolvedValue(agg(10, 0, 0));
    await expect(assertWithinDailyBudget(cfg, 1)).rejects.toBeInstanceOf(AiQuotaError);
  });

  it('refuses when used tokens plus this call’s reserve exceed the token limit', async () => {
    vi.mocked(db.aiUsage.aggregate).mockResolvedValue(agg(1, 400, 200));
    await expect(assertWithinDailyBudget(cfg, 401)).rejects.toBeInstanceOf(AiQuotaError);
    await expect(assertWithinDailyBudget(cfg, 400)).resolves.toBeUndefined();
  });

  it('skips the token check for providers with no token limit', async () => {
    vi.mocked(db.aiUsage.aggregate).mockResolvedValue(agg(1, 9e9, 0));
    await expect(
      assertWithinDailyBudget({ ...cfg, dailyTokens: null }, 9e9),
    ).resolves.toBeUndefined();
  });
});

describe('recordAiUsage', () => {
  it('never throws when the write fails', async () => {
    vi.mocked(db.aiUsage.create).mockRejectedValue(new Error('db down'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(
      recordAiUsage({
        provider: 'groq',
        model: 'm',
        feature: 'f',
        userId: null,
        inputTokens: 1,
        outputTokens: 1,
        latencyMs: 1,
        outcome: 'ok',
      }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});

describe('summarizeAiUsage', () => {
  it('groups by provider, model and feature with distinct users and failure counts', () => {
    const row = (userId: string | null, outcome: string, latencyMs: number) => ({
      provider: 'groq',
      model: 'm',
      feature: 'retail_ask',
      userId,
      outcome,
      inputTokens: 100,
      outputTokens: 10,
      latencyMs,
    });
    const out = summarizeAiUsage([
      row('a', 'ok', 100),
      row('a', 'ok', 300),
      row('b', 'quota', 200),
      { ...row(null, 'ok', 50), provider: 'gemini' },
    ]);
    expect(out[0]).toMatchObject({
      provider: 'groq',
      calls: 3,
      ok: 2,
      failed: 1,
      inputTokens: 300,
      outputTokens: 30,
      users: 2,
      avgLatencyMs: 200,
    });
    expect(out[1]).toMatchObject({ provider: 'gemini', calls: 1, users: 0 });
  });
});
