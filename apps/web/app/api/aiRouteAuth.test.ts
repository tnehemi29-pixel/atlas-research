import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * Every route that can spend on an LLM call must refuse anonymous callers
 * before any provider or database work happens. getCurrentUser is mocked to
 * "nobody signed in"; the AI layer is mocked to fail loudly if reached.
 */

vi.mock('@/lib/auth/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/session')>();
  return { ...actual, getCurrentUser: vi.fn().mockResolvedValue(null) };
});
vi.mock('@/lib/ai/anthropicClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ai/anthropicClient')>();
  return {
    ...actual,
    requestStructuredCompletion: vi.fn(() => {
      throw new Error('AI must not be reached by an anonymous caller');
    }),
  };
});

function req(url: string, method = 'POST'): NextRequest {
  return new NextRequest(new URL(url, 'http://localhost:3000'), { method });
}

const cases: [string, () => Promise<Response>][] = [
  [
    'filing analysis',
    async () =>
      (await import('./v1/filings/[filingId]/analysis/route')).POST(req('/x'), {
        params: { filingId: 'f' },
      }),
  ],
  [
    'filing compare',
    async () =>
      (await import('./v1/filings/[filingId]/compare/route')).POST(req('/x'), {
        params: { filingId: 'f' },
      }),
  ],
  [
    'earnings analysis',
    async () =>
      (await import('./v1/earnings/[earningsCallId]/analysis/route')).POST(req('/x'), {
        params: { earningsCallId: 'e' },
      }),
  ],
  [
    'earnings compare',
    async () =>
      (await import('./v1/earnings/[earningsCallId]/compare/route')).POST(req('/x'), {
        params: { earningsCallId: 'e' },
      }),
  ],
  [
    'earnings vs filing',
    async () =>
      (await import('./v1/earnings/[earningsCallId]/compare-filing/route')).POST(req('/x'), {
        params: { earningsCallId: 'e' },
      }),
  ],
  [
    'research report',
    async () =>
      (await import('./v1/companies/[ticker]/reports/route')).POST(req('/x'), {
        params: { ticker: 'AAPL' },
      }),
  ],
  [
    'workspace assistant',
    async () =>
      (await import('./workspace/[id]/assistant/route')).POST(req('/x'), { params: { id: 'w' } }),
  ],
  [
    'workspace digest',
    async () =>
      (await import('./workspace/[id]/digest/route')).GET(req('/x', 'GET'), {
        params: { id: 'w' },
      }),
  ],
  [
    'investment case assistant',
    async () =>
      (await import('./investment-cases/[id]/assistant/route')).POST(req('/x'), {
        params: { id: 'c' },
      }),
  ],
  [
    'investment memo',
    async () =>
      (await import('./investment-cases/[id]/memo/route')).POST(req('/x'), { params: { id: 'c' } }),
  ],
];

describe('AI routes require sign-in', () => {
  it.each(cases)('%s returns 401 for an anonymous caller', async (_name, call) => {
    const response = await call();
    expect(response.status).toBe(401);
  });
});
