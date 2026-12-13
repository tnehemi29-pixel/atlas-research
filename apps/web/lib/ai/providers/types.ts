import type { AiProviderId } from '../providerConfig';

/** A JSON Schema object describing the result. Same shape the Anthropic
 * tool schemas already used; each adapter converts it as its API needs. */
export type JsonSchema = { type: 'object'; [key: string]: unknown };

export interface StructuredCompletionParams {
  system: string;
  user: string;
  /** Names the JSON object the model must return. */
  toolName: string;
  toolDescription: string;
  toolSchema: JsonSchema;
  maxTokens?: number;
  /** Who and what the call is for, recorded in ai_usage. Defaults to the
   * toolName as the feature and no user. */
  usage?: { feature?: string; userId?: string | null };
}

export interface StructuredCompletionResult {
  /** Parsed JSON. Always zod-validated by the caller before being trusted. */
  data: unknown;
  /** Set by the aiClient facade; optional so test doubles can omit it. */
  provider?: AiProviderId;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface AdapterConfig {
  model: string;
  apiKey: string;
  timeoutMs: number;
}

export type ProviderAdapter = (
  params: StructuredCompletionParams,
  config: AdapterConfig,
) => Promise<Omit<StructuredCompletionResult, 'provider'>>;
