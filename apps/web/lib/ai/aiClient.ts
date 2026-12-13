import { AiNotConfiguredError, AiQuotaError, AiRequestError } from './aiErrors';
import { completeWithAnthropic } from './anthropicClient';
import { resolveAiConfig, type AiProviderId } from './providerConfig';
import { completeWithGemini } from './providers/gemini';
import { completeWithGroq } from './providers/groq';
import type {
  ProviderAdapter,
  StructuredCompletionParams,
  StructuredCompletionResult,
} from './providers/types';
import { assertWithinDailyBudget, estimateTokens, recordAiUsage, type AiOutcome } from './usage';

/**
 * The single entry point every Atlas AI feature uses. It picks the provider
 * from AI_PROVIDER (no fallback to any other provider), checks the daily
 * free-tier budget, calls the adapter, and records usage. Feature code never
 * imports a provider SDK.
 */

export { AiNotConfiguredError, AiQuotaError, AiRequestError } from './aiErrors';
export { isAiConfigured, aiProviderInfo } from './providerConfig';
export type { StructuredCompletionParams, StructuredCompletionResult } from './providers/types';

const ADAPTERS: Record<AiProviderId, ProviderAdapter> = {
  groq: completeWithGroq,
  gemini: completeWithGemini,
  anthropic: completeWithAnthropic,
};

function outcomeOf(error: unknown): AiOutcome {
  if (error instanceof AiQuotaError) return error.kind === 'daily' ? 'budget' : 'quota';
  if (error instanceof AiRequestError && /timed out/i.test(error.message)) return 'timeout';
  return 'error';
}

export async function requestStructuredCompletion(
  params: StructuredCompletionParams,
  /** Test seam; production always uses the real adapters. */
  adapters: Record<AiProviderId, ProviderAdapter> = ADAPTERS,
): Promise<StructuredCompletionResult> {
  const resolved = resolveAiConfig();
  if (!resolved.ok) throw new AiNotConfiguredError(resolved.reason);
  const config = resolved.config;
  const feature = params.usage?.feature ?? params.toolName;
  const userId = params.usage?.userId ?? null;
  const maxTokens = params.maxTokens ?? 8192;
  const base = { provider: config.provider, model: config.model, feature, userId };

  try {
    await assertWithinDailyBudget(
      config,
      estimateTokens(params.system + params.user + JSON.stringify(params.toolSchema)) + maxTokens,
    );
  } catch (error) {
    await recordAiUsage({
      ...base,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: 0,
      outcome: outcomeOf(error),
    });
    throw error;
  }

  const started = Date.now();
  try {
    const result = await adapters[config.provider](
      { ...params, maxTokens },
      { model: config.model, apiKey: config.apiKey, timeoutMs: config.timeoutMs },
    );
    await recordAiUsage({
      ...base,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs: Date.now() - started,
      outcome: 'ok',
    });
    return { ...result, provider: config.provider };
  } catch (error) {
    const wrapped =
      error instanceof AiRequestError ? error : new AiRequestError('AI request failed', error);
    await recordAiUsage({
      ...base,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - started,
      outcome: outcomeOf(wrapped),
    });
    // Server log for investigation: no prompt text, no key, no provider body.
    console.warn('[ai] request failed', {
      provider: config.provider,
      model: config.model,
      feature,
      outcome: outcomeOf(wrapped),
      message: wrapped.message,
    });
    throw wrapped;
  }
}
