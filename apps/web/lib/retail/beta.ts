import { z } from 'zod';
import { db } from '@/lib/db';
import { MOST_USEFUL_OPTIONS } from './betaShared';

export { MOST_USEFUL_OPTIONS, SURVEY_QUESTIONS } from './betaShared';

/**
 * Beta measurement for Atlas Retail: a fixed list of product events and two
 * kinds of feedback. Collects only what the beta questions need. No IP
 * addresses, user agents, emails or free-form event payloads are stored;
 * events are a name, an optional ticker and the account id if signed in.
 */

export const RETAIL_EVENTS = [
  'view_home',
  'view_company',
  'view_financials',
  'view_valuation',
  'view_believe',
  'view_peers',
  'view_risks',
  'view_ask',
  'view_learn',
  'search_select',
  'valuation_slider',
  'valuation_price_entered',
  'model_saved',
  'believe_price_entered',
  'ai_question',
  'glossary_tip',
] as const;
export type RetailEvent = (typeof RETAIL_EVENTS)[number];

const tickerSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9.\-]{1,12}$/)
  .optional()
  .nullable();

export const eventInputSchema = z.object({
  event: z.enum(RETAIL_EVENTS),
  ticker: tickerSchema,
});

export const pageSchema = z
  .string()
  .max(200)
  .regex(/^\/retail(\/[A-Za-z0-9._\-[\]]*)*$/, 'page must be a Retail path');

const shortText = z.string().trim().max(1000).optional().nullable();
const scale = z.number().int().min(1).max(5).optional().nullable();

export const surveyAnswersSchema = z
  .object({
    comprehension: scale,
    independence: z.enum(['yes', 'partly', 'no']).optional().nullable(),
    valuationExplain: shortText,
    mostUseful: z.enum(MOST_USEFUL_OPTIONS).optional().nullable(),
    confusing: shortText,
    wanted: shortText,
    aiUseful: scale,
    aiNotUsed: z.boolean().optional().nullable(),
  })
  .strict();

export const quickAnswersSchema = z
  .object({ clarity: z.enum(['confusing', 'okay', 'clear']) })
  .strict();

export const feedbackInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('quick'),
    page: pageSchema,
    ticker: tickerSchema,
    answers: quickAnswersSchema,
    comment: z.string().trim().max(2000).optional().nullable(),
  }),
  z.object({
    kind: z.literal('survey'),
    page: pageSchema,
    ticker: tickerSchema,
    answers: surveyAnswersSchema,
    comment: z.string().trim().max(2000).optional().nullable(),
  }),
]);
export type FeedbackInput = z.infer<typeof feedbackInputSchema>;

export async function recordEvent(userId: string | null, input: z.infer<typeof eventInputSchema>) {
  await db.productEvent.create({
    data: { userId, event: input.event, ticker: input.ticker ?? null },
  });
}

export async function recordFeedback(userId: string | null, input: FeedbackInput) {
  const rating =
    input.kind === 'survey'
      ? (input.answers.comprehension ?? null)
      : ({ confusing: 1, okay: 3, clear: 5 } as const)[input.answers.clarity];
  await db.betaFeedback.create({
    data: {
      userId,
      kind: input.kind,
      page: input.page,
      ticker: input.ticker ?? null,
      rating,
      answers: input.answers,
      comment: input.comment || null,
    },
  });
}

export function isBetaAdmin(
  email: string | null | undefined,
  env = process.env.BETA_ADMIN_EMAILS,
): boolean {
  if (!email || !env) return false;
  return env
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

export interface BetaSummary {
  participants: number;
  eventCounts: Array<{ event: string; count: number; users: number }>;
  quick: {
    total: number;
    byClarity: Record<string, number>;
    byPage: Array<{ page: string; confusing: number; total: number }>;
  };
  surveys: {
    total: number;
    avgComprehension: number | null;
    avgAiUseful: number | null;
    independence: Record<string, number>;
    mostUseful: Record<string, number>;
  };
  recentComments: Array<{ kind: string; page: string; text: string; createdAt: Date }>;
}

type SurveyAnswers = z.infer<typeof surveyAnswersSchema>;

/** Pure aggregation, separated from the queries so it can be tested. */
export function summarizeBeta(
  events: Array<{ event: string; userId: string | null }>,
  feedback: Array<{
    kind: string;
    page: string;
    answers: unknown;
    comment: string | null;
    createdAt: Date;
    userId: string | null;
  }>,
): BetaSummary {
  const byEvent = new Map<string, { count: number; users: Set<string> }>();
  const participants = new Set<string>();
  for (const e of events) {
    const entry = byEvent.get(e.event) ?? { count: 0, users: new Set<string>() };
    entry.count += 1;
    if (e.userId) {
      entry.users.add(e.userId);
      participants.add(e.userId);
    }
    byEvent.set(e.event, entry);
  }

  const quick = feedback.filter((f) => f.kind === 'quick');
  const byClarity: Record<string, number> = {};
  const pageMap = new Map<string, { confusing: number; total: number }>();
  for (const f of quick) {
    const parsed = quickAnswersSchema.safeParse(f.answers);
    if (!parsed.success) continue;
    byClarity[parsed.data.clarity] = (byClarity[parsed.data.clarity] ?? 0) + 1;
    const p = pageMap.get(f.page) ?? { confusing: 0, total: 0 };
    p.total += 1;
    if (parsed.data.clarity === 'confusing') p.confusing += 1;
    pageMap.set(f.page, p);
  }

  const surveys = feedback
    .filter((f) => f.kind === 'survey')
    .map((f) => surveyAnswersSchema.safeParse(f.answers))
    .filter((r): r is { success: true; data: SurveyAnswers } => r.success)
    .map((r) => r.data);
  const avg = (xs: Array<number | null | undefined>) => {
    const v = xs.filter((x): x is number => typeof x === 'number');
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
  };
  const tally = (xs: Array<string | null | undefined>) =>
    xs.reduce<Record<string, number>>((acc, x) => {
      if (x) acc[x] = (acc[x] ?? 0) + 1;
      return acc;
    }, {});
  for (const f of feedback) if (f.userId) participants.add(f.userId);

  return {
    participants: participants.size,
    eventCounts: [...byEvent.entries()]
      .map(([event, v]) => ({ event, count: v.count, users: v.users.size }))
      .sort((a, b) => b.count - a.count),
    quick: {
      total: quick.length,
      byClarity,
      byPage: [...pageMap.entries()]
        .map(([page, v]) => ({ page, ...v }))
        .sort((a, b) => b.confusing - a.confusing || b.total - a.total),
    },
    surveys: {
      total: surveys.length,
      avgComprehension: avg(surveys.map((s) => s.comprehension)),
      avgAiUseful: avg(surveys.filter((s) => !s.aiNotUsed).map((s) => s.aiUseful)),
      independence: tally(surveys.map((s) => s.independence)),
      mostUseful: tally(surveys.map((s) => s.mostUseful)),
    },
    recentComments: feedback
      .flatMap((f) => {
        const texts: string[] = [];
        if (f.comment) texts.push(f.comment);
        if (f.kind === 'survey') {
          const s = surveyAnswersSchema.safeParse(f.answers);
          if (s.success) {
            if (s.data.confusing) texts.push(`Confusing: ${s.data.confusing}`);
            if (s.data.wanted) texts.push(`Wanted: ${s.data.wanted}`);
            if (s.data.valuationExplain)
              texts.push(`WYHTB in their words: ${s.data.valuationExplain}`);
          }
        }
        return texts.map((text) => ({ kind: f.kind, page: f.page, text, createdAt: f.createdAt }));
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 50),
  };
}

export async function loadBetaSummary(since: Date): Promise<BetaSummary> {
  const [events, feedback] = await Promise.all([
    db.productEvent.findMany({
      where: { createdAt: { gte: since } },
      select: { event: true, userId: true },
    }),
    db.betaFeedback.findMany({
      where: { createdAt: { gte: since } },
      select: {
        kind: true,
        page: true,
        answers: true,
        comment: true,
        createdAt: true,
        userId: true,
      },
    }),
  ]);
  return summarizeBeta(events, feedback);
}
