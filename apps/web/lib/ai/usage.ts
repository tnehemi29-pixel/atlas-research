import { db } from '@/lib/db';
import { AiQuotaError } from './aiErrors';
import type { ActiveAiConfig, AiProviderId } from './providerConfig';

const DAY_MS = 24 * 60 * 60 * 1000;

export type AiOutcome = 'ok' | 'error' | 'quota' | 'timeout' | 'budget';

export interface AiUsageRecord {
  provider: AiProviderId;
  model: string;
  feature: string;
  userId: string | null;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  outcome: AiOutcome;
}

/** Best effort: a failure to record usage is logged and never turns a
 * finished answer into an error. */
export async function recordAiUsage(record: AiUsageRecord): Promise<void> {
  try {
    await db.aiUsage.create({ data: record });
  } catch (error) {
    console.warn('[ai-usage] could not record usage', {
      provider: record.provider,
      feature: record.feature,
      reason: error instanceof Error ? error.name : 'unknown',
    });
  }
}

/** Throws AiQuotaError('daily') when the rolling 24-hour request or token
 * budget for the active provider is used up, counting this call's worst
 * case (`reserveTokens`) too. Calls that never reached the provider
 * (outcome 'budget') are not counted. Separate server instances can race
 * past the line by a request or two, which is why the defaults sit about
 * 10% under the providers' published free limits. */
export async function assertWithinDailyBudget(
  config: Pick<ActiveAiConfig, 'provider' | 'dailyRequests' | 'dailyTokens'>,
  reserveTokens: number,
): Promise<void> {
  const since = new Date(Date.now() - DAY_MS);
  const agg = await db.aiUsage.aggregate({
    where: { provider: config.provider, createdAt: { gte: since }, outcome: { not: 'budget' } },
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true },
  });
  const requests = agg._count._all;
  const tokens = (agg._sum.inputTokens ?? 0) + (agg._sum.outputTokens ?? 0);
  if (requests + 1 > config.dailyRequests) {
    throw new AiQuotaError('Daily AI request budget used up', 'daily');
  }
  if (config.dailyTokens !== null && tokens + reserveTokens > config.dailyTokens) {
    throw new AiQuotaError('Daily AI token budget used up', 'daily');
  }
}

/** Rough token estimate for the budget check only (about 3.5 characters a
 * token for English and numbers); real counts come from the provider. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

export interface AiUsageSummaryRow {
  provider: string;
  model: string;
  feature: string;
  calls: number;
  ok: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  users: number;
  avgLatencyMs: number;
}

export async function loadAiUsageSummary(since: Date): Promise<AiUsageSummaryRow[]> {
  const rows = await db.aiUsage.findMany({
    where: { createdAt: { gte: since } },
    select: {
      provider: true,
      model: true,
      feature: true,
      userId: true,
      outcome: true,
      inputTokens: true,
      outputTokens: true,
      latencyMs: true,
    },
  });
  return summarizeAiUsage(rows);
}

export function summarizeAiUsage(
  rows: Array<{
    provider: string;
    model: string;
    feature: string;
    userId: string | null;
    outcome: string;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
  }>,
): AiUsageSummaryRow[] {
  const groups = new Map<string, AiUsageSummaryRow & { _users: Set<string>; _lat: number }>();
  for (const r of rows) {
    const key = `${r.provider}|${r.model}|${r.feature}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        provider: r.provider,
        model: r.model,
        feature: r.feature,
        calls: 0,
        ok: 0,
        failed: 0,
        inputTokens: 0,
        outputTokens: 0,
        users: 0,
        avgLatencyMs: 0,
        _users: new Set(),
        _lat: 0,
      };
      groups.set(key, g);
    }
    g.calls += 1;
    if (r.outcome === 'ok') g.ok += 1;
    else g.failed += 1;
    g.inputTokens += r.inputTokens;
    g.outputTokens += r.outputTokens;
    g._lat += r.latencyMs;
    if (r.userId) g._users.add(r.userId);
  }
  return [...groups.values()]
    .map(({ _users, _lat, ...g }) => ({
      ...g,
      users: _users.size,
      avgLatencyMs: g.calls ? Math.round(_lat / g.calls) : 0,
    }))
    .sort((a, b) => b.calls - a.calls);
}
