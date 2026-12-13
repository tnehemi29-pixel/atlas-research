import { ApiError, FinishReason, GoogleGenAI } from '@google/genai';
import { AiQuotaError, AiRequestError } from '../aiErrors';
import { toStructuredOutputSchema } from '../anthropicClient';
import { parseJsonObject } from './jsonOutput';
import type { ProviderAdapter } from './types';

/** Gemini adapter (official @google/genai SDK, generateContent with a JSON
 * response schema). */

let cached: { key: string; timeout: number; client: GoogleGenAI } | null = null;

function clientFor(apiKey: string, timeout: number): GoogleGenAI {
  if (!cached || cached.key !== apiKey || cached.timeout !== timeout) {
    cached = {
      key: apiKey,
      timeout,
      client: new GoogleGenAI({ apiKey, httpOptions: { timeout } }),
    };
  }
  return cached.client;
}

export const completeWithGemini: ProviderAdapter = async (params, config) => {
  const ai = clientFor(config.apiKey, config.timeoutMs);
  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;
  try {
    response = await ai.models.generateContent({
      model: config.model,
      contents: params.user,
      config: {
        systemInstruction: `${params.system}\n\nRespond with a single JSON object for "${params.toolName}": ${params.toolDescription}`,
        responseMimeType: 'application/json',
        responseJsonSchema: toStructuredOutputSchema(params.toolSchema),
        maxOutputTokens: params.maxTokens ?? 8192,
        temperature: 0.2,
      },
    });
  } catch (error) {
    throw mapGeminiError(error);
  }

  if (response.promptFeedback?.blockReason) {
    throw new AiRequestError('The model declined to produce this analysis.');
  }
  const finish = response.candidates?.[0]?.finishReason;
  if (finish === FinishReason.MAX_TOKENS) {
    throw new AiRequestError('The model ran out of output space before finishing the analysis.');
  }
  if (finish && finish !== FinishReason.STOP) {
    throw new AiRequestError('The model declined to produce this analysis.');
  }
  const usage = response.usageMetadata;
  return {
    data: parseJsonObject(response.text),
    model: response.modelVersion ?? config.model,
    inputTokens: usage?.promptTokenCount ?? 0,
    // Thinking tokens are billed as output, so they count toward usage.
    outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
  };
};

export function mapGeminiError(error: unknown): AiRequestError {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return new AiQuotaError('Gemini rate limit reached', 'provider', null, error);
    }
    return new AiRequestError(`Gemini request failed (status ${error.status})`, error);
  }
  if (error instanceof Error && /timed? ?out|abort/i.test(error.message)) {
    return new AiRequestError('Gemini request timed out', error);
  }
  return new AiRequestError('Gemini request failed', error);
}
