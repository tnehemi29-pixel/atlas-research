import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import {
  AiRequestError,
  getModel,
  parseStructuredResponse,
  toStructuredOutputSchema,
} from './anthropicClient';
import { FILING_ANALYSIS_TOOL_SCHEMA } from './schema';

function message(overrides: Partial<Anthropic.Message>): Anthropic.Message {
  return {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-5',
    content: [],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 20 },
    ...overrides,
  } as Anthropic.Message;
}

describe('getModel', () => {
  it('defaults to a model that has not been retired', () => {
    const previous = process.env.ANTHROPIC_MODEL;
    delete process.env.ANTHROPIC_MODEL;
    expect(getModel()).toBe('claude-sonnet-5-5');
    if (previous !== undefined) process.env.ANTHROPIC_MODEL = previous;
  });
});

describe('toStructuredOutputSchema', () => {
  it('closes every object and strips constraints structured outputs reject', () => {
    const out = toStructuredOutputSchema({
      type: 'object',
      properties: {
        n: { type: 'integer', minimum: 1 },
        list: { type: 'array', maxItems: 3, items: { type: 'object', properties: {} } },
        // A property literally named "minimum" must survive.
        minimum: { type: 'string', minLength: 1 },
      },
      required: ['n'],
    });
    expect(out).toEqual({
      type: 'object',
      properties: {
        n: { type: 'integer' },
        list: {
          type: 'array',
          items: { type: 'object', properties: {}, additionalProperties: false },
        },
        minimum: { type: 'string' },
      },
      required: ['n'],
      additionalProperties: false,
    });
  });

  it('leaves no object open in a real Atlas schema', () => {
    const text = JSON.stringify(toStructuredOutputSchema(FILING_ANALYSIS_TOOL_SCHEMA));
    const objects = text.match(/"type":"object"/g)?.length ?? 0;
    const closed = text.match(/"additionalProperties":false/g)?.length ?? 0;
    expect(objects).toBeGreaterThan(0);
    expect(closed).toBe(objects);
  });
});

describe('parseStructuredResponse', () => {
  it('parses the JSON text block and reports usage', () => {
    const result = parseStructuredResponse(
      message({ content: [{ type: 'text', text: '{"summary":"ok"}', citations: null }] as never }),
    );
    expect(result).toEqual({
      data: { summary: 'ok' },
      model: 'claude-sonnet-5-5',
      inputTokens: 100,
      outputTokens: 20,
    });
  });

  it('treats a refusal as an error rather than parsing it', () => {
    expect(() => parseStructuredResponse(message({ stop_reason: 'refusal' }))).toThrow(
      AiRequestError,
    );
  });

  it('treats truncated output as an error', () => {
    expect(() =>
      parseStructuredResponse(
        message({
          stop_reason: 'max_tokens',
          content: [{ type: 'text', text: '{"summary":', citations: null }] as never,
        }),
      ),
    ).toThrow(/ran out of output space/);
  });

  it('rejects malformed JSON', () => {
    expect(() =>
      parseStructuredResponse(
        message({ content: [{ type: 'text', text: 'not json', citations: null }] as never }),
      ),
    ).toThrow(/malformed JSON/);
  });
});
