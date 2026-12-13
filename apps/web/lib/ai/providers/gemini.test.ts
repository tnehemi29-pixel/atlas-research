import { beforeEach, describe, expect, it, vi } from 'vitest';

const generateContent = vi.hoisted(() => vi.fn());
const ctorArgs = vi.hoisted(() => [] as unknown[]);

vi.mock('@google/genai', async (orig) => {
  const actual = await orig<typeof import('@google/genai')>();
  class FakeGoogleGenAI {
    models = { generateContent };
    constructor(opts: unknown) {
      ctorArgs.push(opts);
    }
  }
  return { ...actual, GoogleGenAI: FakeGoogleGenAI };
});

import { ApiError, FinishReason } from '@google/genai';
import { AiQuotaError, AiRequestError } from '../aiErrors';
import { completeWithGemini, mapGeminiError } from './gemini';

const params = {
  system: 'sys',
  user: 'Revenue FY2025: $1B',
  toolName: 'retail_answer',
  toolDescription: 'Answer',
  toolSchema: {
    type: 'object' as const,
    properties: { answer: { type: 'string' } },
    required: ['answer'],
  },
  maxTokens: 1500,
};
const config = { model: 'gemini-3.5-flash-lite', apiKey: 'AIza_test', timeoutMs: 1000 };
const reply = (text: string, finishReason = FinishReason.STOP, extra: object = {}) => ({
  text,
  modelVersion: 'gemini-3.5-flash-lite',
  candidates: [{ finishReason }],
  usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 100, thoughtsTokenCount: 50 },
  ...extra,
});

describe('completeWithGemini', () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it('requests JSON with the schema and counts thinking tokens as output', async () => {
    generateContent.mockResolvedValue(reply('{"answer":"Revenue was $1B."}'));
    const r = await completeWithGemini(params, config);
    expect(r).toEqual({
      data: { answer: 'Revenue was $1B.' },
      model: 'gemini-3.5-flash-lite',
      inputTokens: 800,
      outputTokens: 150,
    });
    const req = generateContent.mock.calls[0]![0];
    expect(req.model).toBe('gemini-3.5-flash-lite');
    expect(req.config.responseMimeType).toBe('application/json');
    expect(req.config.responseJsonSchema).toBeDefined();
    expect(req.config.maxOutputTokens).toBe(1500);
    expect(ctorArgs.at(-1)).toEqual({ apiKey: 'AIza_test', httpOptions: { timeout: 1000 } });
  });

  it('errors on truncation, safety blocks and blocked prompts', async () => {
    generateContent.mockResolvedValue(reply('{"answer":"Re', FinishReason.MAX_TOKENS));
    await expect(completeWithGemini(params, config)).rejects.toThrow(/output space/);
    generateContent.mockResolvedValue(reply('', FinishReason.SAFETY));
    await expect(completeWithGemini(params, config)).rejects.toThrow(/declined/);
    generateContent.mockResolvedValue(
      reply('', FinishReason.STOP, { promptFeedback: { blockReason: 'OTHER' } }),
    );
    await expect(completeWithGemini(params, config)).rejects.toThrow(/declined/);
  });

  it('rejects malformed JSON', async () => {
    generateContent.mockResolvedValue(reply('not json'));
    await expect(completeWithGemini(params, config)).rejects.toBeInstanceOf(AiRequestError);
  });

  it('maps 429 to a provider quota error', async () => {
    generateContent.mockRejectedValue(new ApiError({ message: 'RESOURCE_EXHAUSTED', status: 429 }));
    const err = await completeWithGemini(params, config).catch((e) => e);
    expect(err).toBeInstanceOf(AiQuotaError);
    expect((err as AiQuotaError).kind).toBe('provider');
  });
});

describe('mapGeminiError', () => {
  it('maps other statuses and timeouts', () => {
    expect(mapGeminiError(new ApiError({ message: 'x', status: 500 })).message).toBe(
      'Gemini request failed (status 500)',
    );
    expect(mapGeminiError(new Error('The operation was aborted')).message).toMatch(/timed out/);
  });
});
