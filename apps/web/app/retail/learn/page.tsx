import { GLOSSARY } from '@/lib/retail/glossary';

export const metadata = { title: 'Learn · Atlas Retail' };

const ORDER = [
  'freeCashFlow',
  'operatingMargin',
  'dcf',
  'intrinsicValue',
  'wacc',
  'beta',
  'terminalGrowth',
  'terminalValue',
  'equityBridge',
  'sensitivity',
  'reverseDcf',
  'comps',
  'evToEbitda',
] as const;

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Learn the terms</h1>
        <p className="mt-1 text-slate-600">
          Short definitions of every term Atlas Retail uses, in the order you meet them when valuing
          a company.
        </p>
      </header>
      <dl className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {ORDER.map((key) => {
          const entry = GLOSSARY[key];
          return (
            <div key={key} id={key} className="p-5">
              <dt className="font-semibold">{entry.term}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-slate-700">{entry.short}</dd>
              {'more' in entry && entry.more ? (
                <dd className="mt-2 text-sm leading-relaxed text-slate-500">{entry.more}</dd>
              ) : null}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
