/**
 * The one place that decides which AI provider and model Atlas uses.
 * Everything is read from server-side environment variables; none of these
 * names start with NEXT_PUBLIC_, so they never reach the browser.
 *
 * AI_PROVIDER   groq | gemini | anthropic. Unset or anything else means
 *               AI is off. There is no automatic fallback to another
 *               provider, and never to a paid one.
 * GROQ_API_KEY / GEMINI_API_KEY / ANTHROPIC_API_KEY
 * GROQ_MODEL / GEMINI_MODEL / ANTHROPIC_MODEL  optional model overrides
 * AI_ALLOW_PAID_PROVIDER=true  required as well before Anthropic (which has
 *               no free tier) can be used.
 * AI_DAILY_REQUEST_LIMIT / AI_DAILY_TOKEN_LIMIT  optional overrides of the
 *               per-provider daily budget below.
 * AI_TIMEOUT_MS optional request timeout (default 25 s, under the routes'
 *               30 s limit).
 */

export type AiProviderId = 'groq' | 'gemini' | 'anthropic';

type Env = Record<string, string | undefined>;

export interface ProviderDefaults {
  label: string;
  keyVar: string;
  modelVar: string;
  defaultModel: string;
  /** True when every call is billed (no free tier). */
  paidOnly: boolean;
  /** Atlas's own daily ceiling, set below the provider's published free
   * limits so the beta stops before the provider starts refusing or billing.
   * Counted over a rolling 24 hours from the ai_usage table. */
  dailyRequests: number;
  dailyTokens: number | null;
  /** What the person typing a question should know before sending it. */
  dataNotice: string;
}

export const PROVIDERS: Record<AiProviderId, ProviderDefaults> = {
  groq: {
    label: 'Groq',
    keyVar: 'GROQ_API_KEY',
    modelVar: 'GROQ_MODEL',
    // Production model with strict JSON-schema output. Free plan (Groq docs,
    // read 2026-12-13): 30 requests/min, 1,000/day, 8,000 tokens/min,
    // 200,000 tokens/day.
    defaultModel: 'openai/gpt-oss-120b',
    paidOnly: false,
    dailyRequests: 900,
    dailyTokens: 180_000,
    dataNotice:
      'Questions are sent to Groq to write the answer. Groq says it does not train on them. Do not include personal information.',
  },
  gemini: {
    label: 'Google Gemini',
    keyVar: 'GEMINI_API_KEY',
    modelVar: 'GEMINI_MODEL',
    // Stable Flash-Lite model. Google does not publish free-tier daily
    // limits; third-party readings put Flash-Lite near 500 requests/day and
    // Flash near 20, so the default budget is cautious. Check the project's
    // limits in AI Studio and raise AI_DAILY_REQUEST_LIMIT if they allow.
    defaultModel: 'gemini-3.5-flash-lite',
    paidOnly: false,
    dailyRequests: 200,
    dailyTokens: null,
    dataNotice:
      "Questions are sent to Google's Gemini free tier, where Google may use them, including human review, to improve its products. Do not include personal information.",
  },
  anthropic: {
    label: 'Anthropic Claude',
    keyVar: 'ANTHROPIC_API_KEY',
    modelVar: 'ANTHROPIC_MODEL',
    defaultModel: 'claude-sonnet-5-5',
    paidOnly: true,
    dailyRequests: 200,
    dailyTokens: 1_000_000,
    dataNotice:
      'Questions are sent to Anthropic to write the answer. Do not include personal information.',
  },
};

export function selectedProvider(env: Env = process.env): AiProviderId | null {
  const value = env.AI_PROVIDER?.trim().toLowerCase();
  return value === 'groq' || value === 'gemini' || value === 'anthropic' ? value : null;
}

export interface ActiveAiConfig {
  provider: AiProviderId;
  model: string;
  apiKey: string;
  dailyRequests: number;
  dailyTokens: number | null;
  timeoutMs: number;
}

function positiveInt(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** The provider Atlas may call right now, or null with the reason. */
export function resolveAiConfig(
  env: Env = process.env,
): { ok: true; config: ActiveAiConfig } | { ok: false; reason: string } {
  const provider = selectedProvider(env);
  if (!provider)
    return { ok: false, reason: 'AI_PROVIDER is not set to groq, gemini or anthropic' };
  const d = PROVIDERS[provider];
  const apiKey = env[d.keyVar]?.trim();
  if (!apiKey) return { ok: false, reason: `${d.keyVar} is not set` };
  if (d.paidOnly && env.AI_ALLOW_PAID_PROVIDER !== 'true') {
    return {
      ok: false,
      reason: `${d.label} is paid-only; set AI_ALLOW_PAID_PROVIDER=true once spending is approved`,
    };
  }
  return {
    ok: true,
    config: {
      provider,
      model: env[d.modelVar]?.trim() || d.defaultModel,
      apiKey,
      dailyRequests: positiveInt(env.AI_DAILY_REQUEST_LIMIT) ?? d.dailyRequests,
      dailyTokens: positiveInt(env.AI_DAILY_TOKEN_LIMIT) ?? d.dailyTokens,
      timeoutMs: positiveInt(env.AI_TIMEOUT_MS) ?? 25_000,
    },
  };
}

export function isAiConfigured(env: Env = process.env): boolean {
  return resolveAiConfig(env).ok;
}

/** For pages: which provider answers, and the data notice to show. Contains
 * no key. Null when AI is off. */
export function aiProviderInfo(
  env: Env = process.env,
): { provider: AiProviderId; label: string; model: string; dataNotice: string } | null {
  const r = resolveAiConfig(env);
  if (!r.ok) return null;
  const d = PROVIDERS[r.config.provider];
  return {
    provider: r.config.provider,
    label: d.label,
    model: r.config.model,
    dataNotice: d.dataNotice,
  };
}
