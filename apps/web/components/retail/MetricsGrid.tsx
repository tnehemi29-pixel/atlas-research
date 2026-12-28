import type { RetailMetric } from '@/lib/retail/insights';
import { formatMetric, Termed } from './ui';

export function MetricsGrid({ metrics }: { metrics: RetailMetric[] }) {
  return (
    <dl className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => (
        <div key={m.key} className="border-t border-slate-200 py-5">
          <dt className="text-sm font-medium text-slate-700">
            <Termed term={m.learn}>{m.label}</Termed>
          </dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
            {formatMetric(m.value, m.format)}
          </dd>
          <dd className="mt-2 text-sm leading-relaxed text-slate-600">{m.explanation}</dd>
          {m.basis && <dd className="mt-1.5 text-xs text-slate-500">Source: {m.basis}</dd>}
        </div>
      ))}
    </dl>
  );
}
