import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./usage', async (orig) => ({
  ...(await orig<typeof import('./usage')>()),
  assertWithinDailyBudget: vi.fn(),
  recordAiUsage: vi.fn(),
}));

import { AiNotConfiguredError, AiQuotaError, AiRequestError } from './aiErrors';
import { requestStructuredCompletion } from './aiClient';
import { assertWithinDailyBudget, recordAiUsage } from './usage';
import type { ProviderAdapter } from './providers/types';

const params = {
  system: 's',
  user: 'u',
  toolName: 'filing_analysis',
  toolDescription: 'd',
  toolSchema: { type: 'object' as const, properties: {} },
  maxTokens: 1000,
};
const okAdapter: ProviderAdapter = async () => ({
  data: { a: 1 },
  model: 'm-live',
  inputTokens: 10,
  outputTokens: 5,
});
const adapters = (
  overrides: Partial<Record<'groq' | 'gemini' | 'anthropic', ProviderAdapter>>,
) => ({
  groq: vi.fn(okAdapter),
  gemini: vi.fn(okAdapter),
  anthropic: vi.fn(okAdapter),
  ...overrides,
});

describe('requestStructuredCompletion', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(assertWithinDailyBudget).mockResolvedValue();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('throws AiNotConfiguredError and calls nothing when AI is off', async () => {
    vi.stubEnv('AI_PROVIDER', '');
    const a = adapters({});
    await expect(requestStructuredCompletion(params, a)).rejects.toBeInstanceOf(
      AiNotConfiguredError,
    );
    expect(a.groq).not.toHaveBeenCalled();
    expect(recordAiUsage).not.toHaveBeenCalled();
  });

  it('calls only the selected provider and records usage by provider, model, feature and user', async () => {
    vi.stubEnv('AI_PROVIDER', 'gemini');
    vi.stubEnv('GEMINI_API_KEY', 'k');
    const a = adapters({});
    const r = await requestStructuredCompletion(
      { ...params, usage: { feature: 'retail_ask', userId: 'u1' } },
      a,
    );
    expect(r).toMatchObject({ provider: 'gemini', model: 'm-live', data: { a: 1 } });
    expect(a.gemini).toHaveBeenCalledOnce();
    expect(vi.mocked(a.gemini).mock.calls[0]![1]).toEqual({
      model: 'gemini-3.5-flash-lite',
      apiKey: 'k',
      timeoutMs: 25_000,
    });
    expect(a.groq).not.toHaveBeenCalled();
    expect(a.anthropic).not.toHaveBeenCalled();
    expect(recordAiUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'gemini',
        model: 'm-live',
        feature: 'retail_ask',
        userId: 'u1',
        inputTokens: 10,
        outputTokens: 5,
        outcome: 'ok',
      }),
    );
  });

  it('does not fall back to another provider when the selected one fails', async () => {
    vi.stubEnv('AI_PROVIDER', 'groq');
    vi.stubEnv('GROQ_API_KEY', 'k');
    vi.stubEnv('GEMINI_API_KEY', 'k2');
    vi.stubEnv('ANTHROPIC_API_KEY', 'k3');
    vi.stubEnv('AI_ALLOW_PAID_PROVIDER', 'true');
    const a = adapters({
      groq: vi.fn(async () => {
        throw new AiQuotaError('Groq rate limit reached', 'provider', 5);
      }),
    });
    await expect(requestStructuredCompletion(params, a)).rejects.toBeInstanceOf(AiQuotaError);
    expect(a.gemini).not.toHaveBeenCalled();
    expect(a.anthropic).not.toHaveBeenCalled();
    expect(recordAiUsage).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'groq', feature: 'filing_analysis', outcome: 'quota' }),
    );
  });

  it('stops before the provider when the daily budget is used up', async () => {
    vi.stubEnv('AI_PROVIDER', 'groq');
    vi.stubEnv('GROQ_API_KEY', 'k');
    vi.mocked(assertWithinDailyBudget).mockRejectedValue(new AiQuotaError('used', 'daily'));
    const a = adapters({});
    await expect(requestStructuredCompletion(params, a)).rejects.toBeInstanceOf(AiQuotaError);
    expect(a.groq).not.toHaveBeenCalled();
    expect(recordAiUsage).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'budget' }));
    // Reserve covers the prompt estimate plus the full output allowance.
    expect(vi.mocked(assertWithinDailyBudget).mock.calls[0]![1]).toBeGreaterThan(1000);
  });

  it('wraps unknown errors, labels timeouts, and logs no prompt text', async () => {
    vi.stubEnv('AI_PROVIDER', 'groq');
    vi.stubEnv('GROQ_API_KEY', 'k');
    const a = adapters({
      groq: vi.fn(async () => {
        throw new AiRequestError('Groq request timed out');
      }),
    });
    await expect(
      requestStructuredCompletion({ ...params, user: 'SECRET PROMPT' }, a),
    ).rejects.toThrow(/timed out/);
    expect(recordAiUsage).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'timeout' }));
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('SECRET PROMPT');

    a.groq = vi.fn(async () => {
      throw new TypeError('socket hang up');
    });
    await expect(requestStructuredCompletion(params, a)).rejects.toBeInstanceOf(AiRequestError);
  });

  it('refuses Anthropic without paid approval even when its key is set', async () => {
    vi.stubEnv('AI_PROVIDER', 'anthropic');
    vi.stubEnv('ANTHROPIC_API_KEY', 'k');
    vi.stubEnv('AI_ALLOW_PAID_PROVIDER', '');
    const a = adapters({});
    await expect(requestStructuredCompletion(params, a)).rejects.toBeInstanceOf(
      AiNotConfiguredError,
    );
    expect(a.anthropic).not.toHaveBeenCalled();
  });
});
