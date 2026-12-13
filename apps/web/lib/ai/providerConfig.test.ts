import { describe, expect, it } from 'vitest';
import {
  aiProviderInfo,
  isAiConfigured,
  resolveAiConfig,
  selectedProvider,
} from './providerConfig';

describe('resolveAiConfig', () => {
  it('is off when AI_PROVIDER is unset, even with an Anthropic key present', () => {
    const r = resolveAiConfig({ ANTHROPIC_API_KEY: 'sk-ant' });
    expect(r.ok).toBe(false);
    expect(isAiConfigured({ ANTHROPIC_API_KEY: 'sk-ant', GROQ_API_KEY: 'g' })).toBe(false);
  });

  it('rejects unknown provider names', () => {
    expect(selectedProvider({ AI_PROVIDER: 'openai' })).toBeNull();
    expect(selectedProvider({ AI_PROVIDER: ' Groq ' })).toBe('groq');
  });

  it('never falls back to another provider when the selected key is missing', () => {
    const r = resolveAiConfig({ AI_PROVIDER: 'groq', GEMINI_API_KEY: 'x', ANTHROPIC_API_KEY: 'y' });
    expect(r).toEqual({ ok: false, reason: 'GROQ_API_KEY is not set' });
  });

  it('keeps Anthropic off until paid use is explicitly allowed', () => {
    const env = { AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant' };
    const r = resolveAiConfig(env);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/AI_ALLOW_PAID_PROVIDER/);
    expect(resolveAiConfig({ ...env, AI_ALLOW_PAID_PROVIDER: 'yes' }).ok).toBe(false);
    expect(resolveAiConfig({ ...env, AI_ALLOW_PAID_PROVIDER: 'true' }).ok).toBe(true);
  });

  it('uses free-tier defaults under the published limits', () => {
    const groq = resolveAiConfig({ AI_PROVIDER: 'groq', GROQ_API_KEY: 'k' });
    expect(groq.ok && groq.config).toMatchObject({
      provider: 'groq',
      model: 'openai/gpt-oss-120b',
      dailyRequests: 900,
      dailyTokens: 180_000,
      timeoutMs: 25_000,
    });
    const gemini = resolveAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' });
    expect(gemini.ok && gemini.config).toMatchObject({
      model: 'gemini-3.5-flash-lite',
      dailyRequests: 200,
      dailyTokens: null,
    });
  });

  it('applies model and budget overrides, ignoring blank or invalid ones', () => {
    const r = resolveAiConfig({
      AI_PROVIDER: 'groq',
      GROQ_API_KEY: 'k',
      GROQ_MODEL: 'openai/gpt-oss-20b',
      AI_DAILY_REQUEST_LIMIT: '50',
      AI_DAILY_TOKEN_LIMIT: '-3',
      AI_TIMEOUT_MS: '',
    });
    expect(r.ok && r.config).toMatchObject({
      model: 'openai/gpt-oss-20b',
      dailyRequests: 50,
      dailyTokens: 180_000,
      timeoutMs: 25_000,
    });
  });

  it('exposes a data notice for pages but never the key', () => {
    const info = aiProviderInfo({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'secret-key' });
    expect(info?.dataNotice).toMatch(/human review/);
    expect(JSON.stringify(info)).not.toContain('secret-key');
    expect(aiProviderInfo({})).toBeNull();
  });
});
