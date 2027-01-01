import { NextResponse } from 'next/server';
import type { User } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser, unauthorizedResponse, UnauthorizedError } from '@/lib/auth/requireUser';
import { enterpriseAiAccess, enterpriseAiDailyLimit } from '@/lib/auth/accessPolicy';
import {
  AI_RATE_LIMIT,
  rateLimitResponse,
  type RateLimitConfig,
  type RateLimitResult,
} from './rateLimit';

/**
 * Fixed-window rate limiting backed by Postgres, so every server instance
 * shares one count. One atomic statement per check: insert the key, or
 * increment it, or restart it if its window has ended — no read-then-write
 * race between concurrent requests.
 *
 * Unlike the in-memory limiter (which fails open), this one fails CLOSED:
 * it guards AI spend, and an AI call made while the limiter is broken is
 * money spent with no limit at all.
 */
export async function consumeSharedRateLimit(
  bucket: string,
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const fullKey = `${bucket}:${key}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + config.windowMs);

  try {
    const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
      VALUES (${fullKey}, 1, ${resetAt}, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimitBucket"."resetAt" END,
        "updatedAt" = ${now}
      RETURNING "count", "resetAt"`;
    const row = rows[0];
    if (!row) return { allowed: false, retryAfterSeconds: 60 };
    if (row.count > config.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000)),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    return { allowed: false, retryAfterSeconds: 60 };
  }
}

const ENTERPRISE_DAY_MS = 24 * 60 * 60 * 1000;

export type AiRouteGuardResult = { ok: true; user: User } | { ok: false; response: NextResponse };

/**
 * The one entry check for every route that can spend on an LLM call:
 * a signed-in user, then that user's shared AI rate limit. Anonymous
 * callers never reach a provider.
 */
export async function guardAiRoute(
  message = 'Too many AI requests. Please try again shortly.',
  config: RateLimitConfig = AI_RATE_LIMIT,
  /** 'enterprise' routes follow ENTERPRISE_AI_EMAILS (listed users, or
   * everyone with a daily cap when it holds `*`); the Retail assistant
   * passes 'retail' and relies on its plan quota instead. */
  scope: 'enterprise' | 'retail' = 'enterprise',
): Promise<AiRouteGuardResult> {
  let user: User;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError)
      return {
        ok: false,
        response: unauthorizedResponse('Log in or create a free account to use AI features.'),
      };
    throw error;
  }

  const access = scope === 'enterprise' ? enterpriseAiAccess(user.email) : 'unlimited';
  if (access === 'none') {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'AI analysis is not enabled for your account during the beta.',
          code: 'AI_NOT_ENABLED',
        },
        { status: 403 },
      ),
    };
  }

  const { allowed, retryAfterSeconds } = await consumeSharedRateLimit('ai', user.id, config);
  if (!allowed) return { ok: false, response: rateLimitResponse(retryAfterSeconds, message) };

  if (access === 'capped') {
    const limit = enterpriseAiDailyLimit();
    const daily = await consumeSharedRateLimit('ai-enterprise-day', user.id, {
      limit,
      windowMs: ENTERPRISE_DAY_MS,
    });
    if (!daily.allowed) {
      return {
        ok: false,
        response: rateLimitResponse(
          daily.retryAfterSeconds,
          `You've used your ${limit} AI analyses for today. Please try again tomorrow.`,
        ),
      };
    }
  }
  return { ok: true, user };
}
