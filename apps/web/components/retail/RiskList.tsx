import type { RetailRisk } from '@/lib/retail/insights';

const STYLE = {
  high: { dot: 'bg-rose-600', label: 'High', text: 'text-rose-700' },
  medium: { dot: 'bg-amber-500', label: 'Watch', text: 'text-amber-700' },
  info: { dot: 'bg-slate-400', label: 'Note', text: 'text-slate-600' },
} as const;

export function RiskList({ risks, showRule = false }: { risks: RetailRisk[]; showRule?: boolean }) {
  return (
    <ul className="divide-y divide-slate-100">
      {risks.map((r) => {
        const s = STYLE[r.severity];
        return (
          <li key={r.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
            <div>
              <p className="text-sm font-medium text-slate-900">
                {r.title} <span className={`ml-1 text-xs font-semibold ${s.text}`}>{s.label}</span>
              </p>
              <p className="text-sm text-slate-600">{r.detail}</p>
              {showRule && <p className="mt-1 text-xs text-slate-500">Rule: {r.rule}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
