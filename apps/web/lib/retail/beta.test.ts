import { describe, expect, it } from 'vitest';
import { eventInputSchema, feedbackInputSchema, isBetaAdmin, summarizeBeta } from './beta';

describe('input validation', () => {
  it('accepts only listed events and normalizes the ticker', () => {
    expect(eventInputSchema.parse({ event: 'view_valuation', ticker: 'cost' })).toEqual({
      event: 'view_valuation',
      ticker: 'COST',
    });
    expect(eventInputSchema.safeParse({ event: 'keystroke_log' }).success).toBe(false);
    expect(eventInputSchema.safeParse({ event: 'view_home', ticker: '<script>' }).success).toBe(
      false,
    );
  });

  it('rejects unknown survey fields, so nothing extra can be collected', () => {
    const r = feedbackInputSchema.safeParse({
      kind: 'survey',
      page: '/retail/feedback',
      answers: { comprehension: 4, email: 'a@b.c' },
    });
    expect(r.success).toBe(false);
  });

  it('only accepts Retail paths as the page', () => {
    expect(
      feedbackInputSchema.safeParse({
        kind: 'quick',
        page: 'https://x.test',
        answers: { clarity: 'clear' },
      }).success,
    ).toBe(false);
    expect(
      feedbackInputSchema.safeParse({
        kind: 'quick',
        page: '/retail/company/COST/believe',
        answers: { clarity: 'clear' },
      }).success,
    ).toBe(true);
  });

  it('caps scale answers at 1–5', () => {
    expect(
      feedbackInputSchema.safeParse({
        kind: 'survey',
        page: '/retail',
        answers: { comprehension: 9 },
      }).success,
    ).toBe(false);
  });
});

describe('isBetaAdmin', () => {
  it('matches a configured email, case-insensitively, and nothing when unset', () => {
    expect(isBetaAdmin('Owner@Example.com', 'owner@example.com, other@example.com')).toBe(true);
    expect(isBetaAdmin('someone@example.com', 'owner@example.com')).toBe(false);
    expect(isBetaAdmin('owner@example.com', undefined)).toBe(false);
    expect(isBetaAdmin(null, 'owner@example.com')).toBe(false);
  });
});

describe('summarizeBeta (hand-counted)', () => {
  const d = new Date('2026-12-01T00:00:00Z');
  const s = summarizeBeta(
    [
      { event: 'view_valuation', userId: 'a' },
      { event: 'view_valuation', userId: 'a' },
      { event: 'view_valuation', userId: 'b' },
      { event: 'view_believe', userId: null },
    ],
    [
      {
        kind: 'quick',
        page: '/retail/company/[ticker]/believe',
        answers: { clarity: 'confusing' },
        comment: 'Lost me',
        createdAt: d,
        userId: 'a',
      },
      {
        kind: 'quick',
        page: '/retail/company/[ticker]/believe',
        answers: { clarity: 'clear' },
        comment: null,
        createdAt: d,
        userId: 'b',
      },
      {
        kind: 'survey',
        page: '/retail/feedback',
        answers: { comprehension: 4, aiUseful: 2, independence: 'yes', mostUseful: 'Valuation' },
        comment: null,
        createdAt: d,
        userId: 'c',
      },
      {
        kind: 'survey',
        page: '/retail/feedback',
        answers: {
          comprehension: 2,
          aiNotUsed: true,
          aiUseful: 5,
          independence: 'partly',
          confusing: 'WACC',
        },
        comment: null,
        createdAt: d,
        userId: 'a',
      },
    ],
  );

  it('counts events and distinct signed-in users', () => {
    expect(s.eventCounts[0]).toEqual({ event: 'view_valuation', count: 3, users: 2 });
    expect(s.participants).toBe(3);
  });

  it('averages survey scales, ignoring AI ratings from people who did not use it', () => {
    expect(s.surveys.avgComprehension).toBe(3);
    expect(s.surveys.avgAiUseful).toBe(2);
    expect(s.surveys.independence).toEqual({ yes: 1, partly: 1 });
  });

  it('ranks pages by confusion and gathers comments', () => {
    expect(s.quick.byPage[0]).toEqual({
      page: '/retail/company/[ticker]/believe',
      confusing: 1,
      total: 2,
    });
    expect(s.recentComments.map((c) => c.text)).toEqual(
      expect.arrayContaining(['Lost me', 'Confusing: WACC']),
    );
  });
});
