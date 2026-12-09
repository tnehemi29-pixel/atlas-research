import Anthropic from '@anthropic-ai/sdk';

/**
 * The only file that knows Anthropic's API shape — every other AI module
 * calls `requestStructuredCompletion`, never the Anthropic SDK directly.
 * Mirrors lib/providers/fmp.ts's adapter pattern: a dedicated
 * not-configured error so callers can degrade gracefully (filing retrieval/
 * processing/search all work without an API key; only AI analysis is
 * unavailable), and a request error for anything that fails after that.
 */

export class AiNotConfiguredError extends Error {
  constructor(message = 'ANTHROPIC_API_KEY is not configured') {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    public readonly sourceError?: unknown,
  ) {
    super(message);
    this.name = 'AiRequestError';
  }
}

/** claude-sonnet-4-5 (the previous default) was retired on Anthropic's API on
 * November 30, 2026. Claude Sonnet 5.5 is its replacement. */
const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** Tracked per-analysis in the database (FilingAnalysis.model /
 * FilingComparison.model) — reading this from an env var rather than
 * hardcoding it means a model upgrade is a config change, and every
 * existing analysis still records exactly which model produced it. */
export function getModel(): string {
  return process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
}

/** Server-side-only check for whether AI generation is available at all —
 * lets Server Components decide whether to render a "Generate" action
 * before a user ever clicks it and hits AiNotConfiguredError, rather than
 * showing (and then hiding) a button that was always going to fail. */
export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let cachedClient: Anthropic | null = null;

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError();
  if (!cachedClient) cachedClient = new Anthropic({ apiKey });
  return cachedClient;
}

export interface StructuredCompletionParams {
  system: string;
  user: string;
  /** Names the JSON object the model must return. Output is constrained to
   * `toolSchema` by structured outputs — the mechanism behind "do not allow
   * the LLM to return arbitrary free-form data." */
  toolName: string;
  toolDescription: string;
  toolSchema: Anthropic.Tool.InputSchema;
  maxTokens?: number;
}

export interface StructuredCompletionResult {
  /** The parsed JSON object — always zod-validated by the caller before
   * being trusted (see lib/ai/schema.ts); `strict: true` below asks
   * Anthropic to guarantee schema conformance, but a second, independent
   * validation layer is kept regardless — "if validation fails, retry or
   * gracefully report the failure" applies even to a provider that claims
   * to guarantee its own output. */
  data: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export async function requestStructuredCompletion(
  params: StructuredCompletionParams,
): Promise<StructuredCompletionResult> {
  const anthropic = getClient();
  const model = getModel();

  let response: Anthropic.Message;
  try {
    // Structured outputs (output_config.format) instead of a forced tool
    // call: current Claude models reject tool_choice {type: 'tool'} with a
    // 400. The JSON schema is the same one the tool used to carry, so every
    // caller's schema and zod validation are unchanged.
    response = await anthropic.messages.create({
      model,
      max_tokens: params.maxTokens ?? 8192,
      system: `${params.system}\n\nRespond with a single JSON object for "${params.toolName}": ${params.toolDescription}`,
      messages: [{ role: 'user', content: params.user }],
      output_config: {
        format: { type: 'json_schema', schema: toStructuredOutputSchema(params.toolSchema) },
        effort: getEffort(),
      },
    });
  } catch (sourceError) {
    throw new AiRequestError(
      sourceError instanceof Error ? sourceError.message : 'Anthropic API request failed',
      sourceError,
    );
  }

  return parseStructuredResponse(response);
}

const UNSUPPORTED_KEYWORDS = new Set([
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'uniqueItems',
  'pattern',
]);

/** Structured outputs accept a subset of JSON Schema: every object needs
 * `additionalProperties: false`, and numeric/string/array constraints are
 * rejected. Constraints dropped here are still enforced afterwards by each
 * caller's zod schema, so nothing is lost — only where it is checked moves.
 * Exported for tests. */
export function toStructuredOutputSchema(schema: unknown): Record<string, unknown> {
  return normalize(schema) as Record<string, unknown>;
}

function normalize(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(normalize);
  if (node === null || typeof node !== 'object') return node;

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (UNSUPPORTED_KEYWORDS.has(key)) continue;
    if (key === 'properties' && value && typeof value === 'object') {
      out.properties = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([name, child]) => [
          name,
          normalize(child),
        ]),
      );
      continue;
    }
    out[key] = normalize(value);
  }
  if (out.type === 'object') out.additionalProperties = false;
  return out;
}

/** Thinking depth. "low" keeps structured extraction fast enough for the
 * routes' 30-second limit and cheap; overridable per deployment. */
export function getEffort(): 'low' | 'medium' | 'high' {
  const value = process.env.ANTHROPIC_EFFORT;
  return value === 'medium' || value === 'high' ? value : 'low';
}

/** Exported for tests. Refusals and truncated output are reported as
 * request errors, never parsed into a partial (and possibly wrong) result. */
export function parseStructuredResponse(response: Anthropic.Message): StructuredCompletionResult {
  if (response.stop_reason === 'refusal') {
    throw new AiRequestError('The model declined to produce this analysis.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AiRequestError('The model ran out of output space before finishing the analysis.');
  }

  const text = response.content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('');
  if (!text.trim()) {
    throw new AiRequestError('The model did not return a structured response.');
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (sourceError) {
    throw new AiRequestError('The model returned malformed JSON.', sourceError);
  }

  return {
    data,
    model: response.model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
