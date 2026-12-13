import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';

vi.mock('@/lib/ai/aiClient', async (orig) => ({
  ...(await orig<typeof import('@/lib/ai/aiClient')>()),
  isAiConfigured: vi.fn(),
}));
vi.mock('@/lib/security/sharedRateLimit', () => ({
  guardAiRoute: vi.fn(),
  consumeSharedRateLimit: vi.fn(),
}));
vi.mock('@/lib/retail/companyData', () => ({ loadRetailCompany: vi.fn() }));
vi.mock('@/lib/retail/assistantContext', () => ({
  buildRetailAssistantContext: vi.fn(),
  validSourceIds: vi.fn(),
}));
vi.mock('@/lib/ai/retailAssistant', async (orig) => ({
  ...(await orig<typeof import('@/lib/ai/retailAssistant')>()),
  askRetailAssistant: vi.fn(),
}));

import { AiQuotaError, AiRequestError, isAiConfigured } from '@/lib/ai/aiClient';
import { consumeSharedRateLimit, guardAiRoute } from '@/lib/security/sharedRateLimit';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { askRetailAssistant } from '@/lib/ai/retailAssistant';
import { buildRetailAssistantContext, validSourceIds } from '@/lib/retail/assistantContext';
import { POST } from './route';

const ctx = { params: { ticker: 'x' } };
const ask = (body: unknown) =>
  POST(new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body) }), ctx);
const user = (retailPlan: string) => ({ id: 'u1', retailPlan }) as never;

describe('POST /api/v1/retail/companies/[ticker]/ask', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isAiConfigured).mockReturnValue(true);
    vi.mocked(guardAiRoute).mockResolvedValue({ ok: true, user: user('BETA') });
    vi.mocked(consumeSharedRateLimit).mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    vi.mocked(loadRetailCompany).mockResolvedValue({ status: 'ok', data: {} as never });
    vi.mocked(buildRetailAssistantContext).mockReturnValue({
      ticker: 'X',
      companyName: 'X',
      sources: [
        { id: 'fin:FY2025:revenue', kind: 'filing', label: 'Revenue', value: '$1B' },
        { id: 'risk:none', kind: 'risk', label: 'Risk checks', value: 'None fired.' },
      ],
      gaps: [],
    });
    vi.mocked(validSourceIds).mockReturnValue(new Set(['fin:FY2025:revenue', 'risk:none']));
  });

  it('rejects an empty or overlong question before anything else', async () => {
    expect((await ask({ question: '  ' })).status).toBe(400);
    expect((await ask({ question: 'x'.repeat(501) })).status).toBe(400);
    expect(guardAiRoute).not.toHaveBeenCalled();
  });

  it('returns 503 without consuming any limit when AI is not configured', async () => {
    vi.mocked(isAiConfigured).mockReturnValue(false);
    const res = await ask({ question: 'How is revenue trending?' });
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('AI_NOT_CONFIGURED');
    expect(guardAiRoute).not.toHaveBeenCalled();
    expect(consumeSharedRateLimit).not.toHaveBeenCalled();
  });

  it('passes through the sign-in / hourly guard response', async () => {
    vi.mocked(guardAiRoute).mockResolvedValue({
      ok: false,
      response: NextResponse.json({}, { status: 401 }),
    });
    expect((await ask({ question: 'q' })).status).toBe(401);
    expect(askRetailAssistant).not.toHaveBeenCalled();
  });

  it('refuses plans without the assistant', async () => {
    vi.mocked(guardAiRoute).mockResolvedValue({ ok: true, user: user('FREE') });
    expect((await ask({ question: 'q' })).status).toBe(403);
    expect(askRetailAssistant).not.toHaveBeenCalled();
  });

  it('enforces the daily quota per user from the plan', async () => {
    vi.mocked(consumeSharedRateLimit).mockResolvedValue({
      allowed: false,
      retryAfterSeconds: 3600,
    });
    const res = await ask({ question: 'q' });
    expect(res.status).toBe(429);
    expect(consumeSharedRateLimit).toHaveBeenCalledWith('retail-ai-day', 'u1', {
      limit: 20,
      windowMs: 86_400_000,
    });
    expect(askRetailAssistant).not.toHaveBeenCalled();
  });

  it('returns the answer with only the sources it cited', async () => {
    vi.mocked(askRetailAssistant).mockResolvedValue({
      payload: {
        answer: 'Revenue was $1B.',
        facts: [{ statement: 'Revenue was $1B.', source_ids: ['fin:FY2025:revenue'] }],
        interpretation: [],
        uncertainty: [],
        removedFacts: 0,
      },
      model: 'm',
      inputTokens: 1,
      outputTokens: 1,
    });
    const res = await ask({ question: 'What was revenue?' });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.sources.map((s: { id: string }) => s.id)).toEqual(['fin:FY2025:revenue']);
  });

  it('maps a provider failure to 502', async () => {
    vi.mocked(askRetailAssistant).mockRejectedValue(new AiRequestError('boom'));
    expect((await ask({ question: 'q' })).status).toBe(502);
  });

  it('passes the user id for usage attribution', async () => {
    vi.mocked(askRetailAssistant).mockResolvedValue({
      payload: { answer: 'a', facts: [], interpretation: [], uncertainty: [], removedFacts: 0 },
      model: 'm',
      inputTokens: 1,
      outputTokens: 1,
    });
    await ask({ question: 'q' });
    expect(vi.mocked(askRetailAssistant).mock.calls[0]![3]).toBe('u1');
  });

  it('maps the app-wide daily budget to 429 with a plain message', async () => {
    vi.mocked(askRetailAssistant).mockRejectedValue(
      new AiQuotaError('Daily AI request budget used up', 'daily'),
    );
    const res = await ask({ question: 'q' });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('3600');
    const json = await res.json();
    expect(json.error).toMatch(/allowance for the beta has been used up/);
    expect(JSON.stringify(json)).not.toMatch(/budget used up/);
  });

  it('maps a provider rate limit to 429 using its retry-after', async () => {
    vi.mocked(askRetailAssistant).mockRejectedValue(
      new AiQuotaError('Groq rate limit reached', 'provider', 12),
    );
    const res = await ask({ question: 'q' });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('12');
    expect(JSON.stringify(await res.json())).not.toMatch(/Groq/);
  });

  it('never leaks provider error text on 502', async () => {
    vi.mocked(askRetailAssistant).mockRejectedValue(
      new AiRequestError('Groq request failed (status 500) req_abc'),
    );
    const res = await ask({ question: 'q' });
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toMatch(/Groq|req_abc/);
  });

  it('404s an unknown company', async () => {
    vi.mocked(loadRetailCompany).mockResolvedValue({ status: 'notFound' });
    expect((await ask({ question: 'q' })).status).toBe(404);
  });
});
