import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.hoisted(() => vi.fn());
const ctorArgs = vi.hoisted(() => [] as unknown[]);

vi.mock('groq-sdk', async (orig) => {
  const actual = await orig<typeof import('groq-sdk')>();
  const Real = actual.default;
  class FakeGroq extends Real {
    constructor(opts: ConstructorParameters<typeof Real>[0]) {
      super(opts);
      ctorArgs.push(opts);
      (this as unknown as { chat: unknown }).chat = { completions: { create } };
    }
  }
  return { ...actual, default: FakeGroq };
});

import Groq from 'groq-sdk';
import { AiQuotaError, AiRequestError } from '../aiErrors';
import { completeWithGroq, mapGroqError } from './groq';

const schema = {
  type: 'object' as const,
  properties: { answer: { type: 'string' } },
  required: ['answer'],
};
const params = {
  system: 'sys',
  user: 'Revenue FY2025: $1B',
  toolName: 'retail answer',
  toolDescription: 'Answer the question',
  toolSchema: schema,
  maxTokens: 1500,
};
const config = { model: 'openai/gpt-oss-120b', apiKey: 'gsk_test', timeoutMs: 1000 };
const reply = (content: string | null, finish = 'stop') => ({
  model: 'openai/gpt-oss-120b',
  choices: [{ finish_reason: finish, message: { content } }],
  usage: { prompt_tokens: 900, completion_tokens: 120 },
});

describe('completeWithGroq', () => {
  beforeEach(() => {
    create.mockReset();
  });

  it('sends a strict JSON-schema request and returns parsed data with token usage', async () => {
    create.mockResolvedValue(reply('{"answer":"Revenue was $1B."}'));
    const r = await completeWithGroq(params, config);
    expect(r).toEqual({
      data: { answer: 'Revenue was $1B.' },
      model: 'openai/gpt-oss-120b',
      inputTokens: 900,
      outputTokens: 120,
    });
    const body = create.mock.calls[0]![0];
    expect(body.model).toBe('openai/gpt-oss-120b');
    expect(body.max_completion_tokens).toBe(1500);
    expect(body.response_format.type).toBe('json_schema');
    expect(body.response_format.json_schema.name).toBe('retail_answer');
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.messages[1]).toEqual({ role: 'user', content: 'Revenue FY2025: $1B' });
    expect(ctorArgs.at(-1)).toMatchObject({ apiKey: 'gsk_test', timeout: 1000, maxRetries: 1 });
  });

  it('treats a cut-off reply as an error, not a partial answer', async () => {
    create.mockResolvedValue(reply('{"answer":"Rev', 'length'));
    await expect(completeWithGroq(params, config)).rejects.toThrow(/ran out of output space/);
  });

  it('rejects malformed content', async () => {
    create.mockResolvedValue(reply('Sure! Revenue was $1B.'));
    await expect(completeWithGroq(params, config)).rejects.toBeInstanceOf(AiRequestError);
    create.mockResolvedValue(reply(null));
    await expect(completeWithGroq(params, config)).rejects.toBeInstanceOf(AiRequestError);
  });

  it('maps SDK errors to Atlas errors', async () => {
    const sdkError = new Groq.RateLimitError(
      429,
      {},
      'rate limited',
      new Headers({ 'retry-after': '7' }),
    );
    create.mockImplementation(async () => {
      throw sdkError;
    });
    const err = await completeWithGroq(params, config).catch((e) => e);
    expect(err).toBeInstanceOf(AiQuotaError);
    expect(err.kind).toBe('provider');
    expect(err.retryAfterSeconds).toBe(7);
  });
});

describe('mapGroqError', () => {
  it('maps timeouts, API errors and unknown errors', () => {
    expect(mapGroqError(new Groq.APIConnectionTimeoutError()).message).toMatch(/timed out/);
    expect(mapGroqError(new Groq.InternalServerError(500, {}, 'x', new Headers())).message).toBe(
      'Groq request failed (status 500)',
    );
    expect(mapGroqError(new Error('?'))).toBeInstanceOf(AiRequestError);
  });
});
