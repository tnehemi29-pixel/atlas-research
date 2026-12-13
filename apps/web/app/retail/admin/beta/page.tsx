import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isBetaAdmin, loadBetaSummary } from '@/lib/retail/beta';
import { loadAiUsageSummary } from '@/lib/ai/usage';
import { aiProviderInfo } from '@/lib/ai/aiClient';
import { Card, CardTitle } from '@/components/retail/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Beta results · Atlas Retail', robots: { index: false } };

export default async function BetaAdminPage({ searchParams }: { searchParams: { days?: string } }) {
  const user = await getCurrentUser();
  // Same 404 for signed-out users and non-admins: the page's existence isn't revealed.
  if (!user || !isBetaAdmin(user.email)) notFound();

  const days = Math.min(365, Math.max(1, Number(searchParams.days) || 30));
  const since = new Date(Date.now() - days * 86_400_000);
  const [s, ai] = await Promise.all([loadBetaSummary(since), loadAiUsageSummary(since)]);
  const provider = aiProviderInfo();
  const fmt = (x: number | null) => (x === null ? '—' : x.toFixed(1));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Beta results, last {days} days</h1>
        <p className="mt-1 text-sm text-slate-600">
          Counts of what was recorded. No results means nobody has used the beta in this window yet.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ['Signed-in participants', String(s.participants)],
          ['Surveys', String(s.surveys.total)],
          ['Avg. understanding (1–5)', fmt(s.surveys.avgComprehension)],
          ['Avg. AI usefulness (1–5)', fmt(s.surveys.avgAiUseful)],
        ].map(([k, v]) => (
          <Card key={k}>
            <p className="text-xs text-slate-500">{k}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{v}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Feature usage</CardTitle>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1 font-medium">Event</th>
                <th className="py-1 text-right font-medium">Count</th>
                <th className="py-1 text-right font-medium">Signed-in users</th>
              </tr>
            </thead>
            <tbody>
              {s.eventCounts.map((e) => (
                <tr key={e.event} className="border-t border-slate-100">
                  <td className="py-1.5">{e.event}</td>
                  <td className="py-1.5 text-right">{e.count}</td>
                  <td className="py-1.5 text-right">{e.users}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <CardTitle>Where people got confused</CardTitle>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1 font-medium">Page</th>
                <th className="py-1 text-right font-medium">Confusing</th>
                <th className="py-1 text-right font-medium">Responses</th>
              </tr>
            </thead>
            <tbody>
              {s.quick.byPage.map((p) => (
                <tr key={p.page} className="border-t border-slate-100">
                  <td className="py-1.5">{p.page}</td>
                  <td className="py-1.5 text-right">{p.confusing}</td>
                  <td className="py-1.5 text-right">{p.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-slate-500">
            Independent research: yes {s.surveys.independence.yes ?? 0}, partly{' '}
            {s.surveys.independence.partly ?? 0}, no {s.surveys.independence.no ?? 0}. Most used:{' '}
            {Object.entries(s.surveys.mostUseful)
              .map(([k, v]) => `${k} ${v}`)
              .join(', ') || '—'}
            .
          </p>
        </Card>
      </div>
      <Card>
        <CardTitle>AI usage</CardTitle>
        <p className="mb-2 text-xs text-slate-500">
          Active provider: {provider ? `${provider.label} (${provider.model})` : 'none (AI is off)'}
          . Failed calls include quota, timeout and budget refusals.
        </p>
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-1 font-medium">Provider · model</th>
              <th className="py-1 font-medium">Feature</th>
              <th className="py-1 text-right font-medium">Calls</th>
              <th className="py-1 text-right font-medium">Failed</th>
              <th className="py-1 text-right font-medium">Tokens in / out</th>
              <th className="py-1 text-right font-medium">Users</th>
              <th className="py-1 text-right font-medium">Avg. ms</th>
            </tr>
          </thead>
          <tbody>
            {ai.map((r) => (
              <tr
                key={`${r.provider}|${r.model}|${r.feature}`}
                className="border-t border-slate-100"
              >
                <td className="py-1.5">
                  {r.provider} · {r.model}
                </td>
                <td className="py-1.5">{r.feature}</td>
                <td className="py-1.5 text-right">{r.calls}</td>
                <td className="py-1.5 text-right">{r.failed}</td>
                <td className="py-1.5 text-right">
                  {r.inputTokens.toLocaleString()} / {r.outputTokens.toLocaleString()}
                </td>
                <td className="py-1.5 text-right">{r.users}</td>
                <td className="py-1.5 text-right">{r.avgLatencyMs ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {ai.length === 0 && (
          <p className="mt-2 text-sm text-slate-500">No AI calls in this window.</p>
        )}
      </Card>
      <Card>
        <CardTitle>Recent comments</CardTitle>
        {s.recentComments.length === 0 ? (
          <p className="text-sm text-slate-500">None yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {s.recentComments.map((c, i) => (
              <li key={i} className="py-2">
                <p>{c.text}</p>
                <p className="text-xs text-slate-400">
                  {c.kind} · {c.page} · {c.createdAt.toISOString().slice(0, 10)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
