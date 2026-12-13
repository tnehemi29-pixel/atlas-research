import Groq from 'groq-sdk';
import { AiQuotaError, AiRequestError } from '../aiErrors';
import { toStructuredOutputSchema } from '../anthropicClient';
import { isStrictCompatible, parseJsonObject } from './jsonOutput';
import type { ProviderAdapter } from './types';

/** Groq adapter (official groq-sdk, OpenAI-compatible chat completions with
 * JSON-schema structured output). */

let cached: { key: string; timeout: number; client: Groq } | null = null;

function clientFor(apiKey: string, timeout: number): Groq {
  if (!cached || cached.key !== apiKey || cached.timeout !== timeout) {
    // One retry at most: the SDK waits for retry-after on 429, which
    // respects the limit rather than working around it.
    cached = { key: apiKey, timeout, client: new Groq({ apiKey, timeout, maxRetries: 1 }) };
  }
  return cached.client;
}

export const completeWithGroq: ProviderAdapter = async (params, config) => {
  const groq = clientFor(config.apiKey, config.timeoutMs);
  const schema = toStructuredOutputSchema(params.toolSchema);
  let response: Groq.Chat.ChatCompletion;
  try {
    response = await groq.chat.completions.create({
      model: config.model,
      max_completion_tokens: params.maxTokens ?? 8192,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `${params.system}\n\nRespond with a single JSON object for "${params.toolName}": ${params.toolDescription}`,
        },
        { role: 'user', content: params.user },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: params.toolName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
          schema,
          strict: isStrictCompatible(schema),
        },
      },
    });
  } catch (error) {
    throw mapGroqError(error);
  }

  const choice = response.choices[0];
  if (choice?.finish_reason === 'length') {
    throw new AiRequestError('The model ran out of output space before finishing the analysis.');
  }
  return {
    data: parseJsonObject(choice?.message?.content),
    model: response.model ?? config.model,
    inputTokens: response.usage?.prompt_tokens ?? 0,
    outputTokens: response.usage?.completion_tokens ?? 0,
  };
};

export function mapGroqError(error: unknown): AiRequestError {
  if (error instanceof Groq.RateLimitError) {
    const retry = Number(error.headers?.get?.('retry-after') ?? NaN);
    return new AiQuotaError(
      'Groq rate limit reached',
      'provider',
      Number.isFinite(retry) ? retry : null,
      error,
    );
  }
  if (error instanceof Groq.APIConnectionTimeoutError) {
    return new AiRequestError('Groq request timed out', error);
  }
  if (error instanceof Groq.APIError) {
    return new AiRequestError(`Groq request failed (status ${error.status ?? 'unknown'})`, error);
  }
  return new AiRequestError('Groq request failed', error);
}
