import { NextResponse } from 'next/server';
import {
  AiNotConfiguredError,
  AiQuotaError,
  AiRequestError,
  isAiConfigured,
} from '@/lib/ai/aiClient';
import { userFacingAiError } from '@/lib/ai/aiErrors';
import { askRetailAssistant, MAX_QUESTION_LENGTH } from '@/lib/ai/retailAssistant';
import { buildRetailAssistantContext, validSourceIds } from '@/lib/retail/assistantContext';
import { loadRetailCompany } from '@/lib/retail/companyData';
import { getRetailEntitlements } from '@/lib/entitlements';
import { consumeSharedRateLimit, guardAiRoute } from '@/lib/security/sharedRateLimit';
import { rateLimitResponse } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** POST /api/v1/retail/companies/[ticker]/ask { question }
 *
 * Runs only when a signed-in user presses Ask. Checks, in order: a valid
 * question, that AI is configured (no limiter is consumed otherwise), sign-in
 * and the shared hourly AI limit, the plan's assistant entitlement, then the
 * plan's daily question quota. The model sees only the context built from
 * this company's filings and Atlas's own calculations, and every citation it
 * returns is checked against that context. */
export async function POST(request: Request, { params }: { params: { ticker: string } }) {
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) return NextResponse.json({ error: 'Type a question first.' }, { status: 400 });
  if (question.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      { error: `Questions can be at most ${MAX_QUESTION_LENGTH} characters.` },
      { status: 400 },
    );
  }

  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        error: 'The research assistant is not switched on in this environment.',
        code: 'AI_NOT_CONFIGURED',
      },
      { status: 503 },
    );
  }

  const guard = await guardAiRoute(
    'Too many questions in the last hour. Please try again later.',
    undefined,
    'retail',
  );
  if (!guard.ok) return guard.response;
  const user = guard.user;

  const entitlements = getRetailEntitlements(user);
  if (!entitlements.features.aiAssistant || entitlements.aiQuestionsPerDay <= 0) {
    return NextResponse.json(
      { error: 'Your plan does not include the research assistant.' },
      { status: 403 },
    );
  }
  const daily = await consumeSharedRateLimit('retail-ai-day', user.id, {
    limit: entitlements.aiQuestionsPerDay,
    windowMs: DAY_MS,
  });
  if (!daily.allowed) {
    return rateLimitResponse(
      daily.retryAfterSeconds,
      `You've used your ${entitlements.aiQuestionsPerDay} questions for today.`,
    );
  }

  const company = await loadRetailCompany(params.ticker, user.id);
  if (company.status === 'notFound')
    return NextResponse.json({ error: 'Company not found.' }, { status: 404 });
  if (company.status === 'unavailable') {
    return NextResponse.json({ error: 'Company data is unavailable right now.' }, { status: 503 });
  }

  const context = buildRetailAssistantContext(company.data);
  try {
    const result = await askRetailAssistant(context, question, validSourceIds(context), user.id);
    const cited = new Set(result.payload.facts.flatMap((f) => f.source_ids));
    return NextResponse.json({
      answer: result.payload,
      sources: context.sources.filter((s) => cited.has(s.id)),
      model: result.model,
      provider: result.provider ?? null,
    });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json(
        {
          error: 'The research assistant is not switched on in this environment.',
          code: 'AI_NOT_CONFIGURED',
        },
        { status: 503 },
      );
    }
    if (error instanceof AiQuotaError) {
      return rateLimitResponse(
        error.retryAfterSeconds ?? (error.kind === 'daily' ? 3600 : 60),
        userFacingAiError(error),
      );
    }
    if (error instanceof AiRequestError) {
      return NextResponse.json({ error: userFacingAiError(error) }, { status: 502 });
    }
    throw error;
  }
}
