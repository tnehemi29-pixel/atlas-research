import type { RetailMetric } from '@/lib/retail/insights';
import { formatMetric, Termed } from './ui';

export function MetricsGrid({ metrics }: { metrics: RetailMetric[] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => (
        <div key={m.key} className="rounded-xl border border-slate-200 p-4">
          <dt className="text-xs font-medium text-slate-500">
            <Termed term={m.learn}>{m.label}</Termed>
          </dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
            {formatMetric(m.value, m.format)}
          </dd>
          <dd className="mt-2 text-xs leading-relaxed text-slate-600">{m.explanation}</dd>
          {m.basis && <dd className="mt-2 text-[11px] text-slate-400">Source: {m.basis}</dd>}
        </div>
      ))}
    </dl>
  );
}
