'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FinancialSeriesRow } from '@/lib/retail/financialSeries';
import { formatCompactCurrency } from '@/lib/utils/format';
import { formatPct } from './ui';

// Same CVD-validated pair as the Enterprise financial charts (see
// components/company/financials/charts/FinancialCharts.tsx), plus a neutral.
const GREEN = '#0d8a63';
const ORANGE = '#c2660c';
const SLATE = '#475569';
const GRID = '#e2e8f0';
const TICK = { fontSize: 11, fill: '#64748b' };

const money = (v: unknown) => (typeof v === 'number' ? formatCompactCurrency(v) : '—');
const pct = (v: unknown) => (typeof v === 'number' ? formatPct(v) : '—');

function Frame({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactElement;
}) {
  return (
    <figure className="rounded-2xl border border-slate-200 bg-white p-5">
      <figcaption>
        <p className="text-[15px] font-semibold tracking-tight">{title}</p>
        <p className="text-xs text-slate-500">{note}</p>
      </figcaption>
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function RetailFinancialCharts({ rows }: { rows: FinancialSeriesRow[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Frame title="Revenue and profit" note="Sales and net income each fiscal year.">
        <BarChart data={rows}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={money} width={64} />
          <Tooltip formatter={money} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar
            isAnimationActive={false}
            dataKey="revenue"
            name="Revenue"
            fill={GREEN}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            isAnimationActive={false}
            dataKey="netIncome"
            name="Net income"
            fill={ORANGE}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </Frame>
      <Frame title="Margins" note="How many cents of each sales dollar are left at each step.">
        <LineChart data={rows}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={pct} width={52} />
          <Tooltip formatter={pct} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Line
            isAnimationActive={false}
            dataKey="grossMargin"
            name="Gross"
            stroke={SLATE}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
          />
          <Line
            isAnimationActive={false}
            dataKey="operatingMargin"
            name="Operating"
            stroke={GREEN}
            strokeWidth={2.5}
            dot={false}
          />
          <Line
            isAnimationActive={false}
            dataKey="netMargin"
            name="Net"
            stroke={ORANGE}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </Frame>
      <Frame
        title="Cash generation"
        note="Free cash flow is operating cash flow minus capital spending."
      >
        <BarChart data={rows}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={money} width={64} />
          <Tooltip formatter={money} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar
            isAnimationActive={false}
            dataKey="operatingCashFlow"
            name="Operating cash flow"
            fill={SLATE}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            isAnimationActive={false}
            dataKey="freeCashFlow"
            name="Free cash flow"
            fill={GREEN}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </Frame>
      <Frame title="Debt and cash" note="Borrowings against cash on hand at each year end.">
        <BarChart data={rows}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={money} width={64} />
          <Tooltip formatter={money} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar
            isAnimationActive={false}
            dataKey="totalDebt"
            name="Total debt"
            fill={ORANGE}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            isAnimationActive={false}
            dataKey="cash"
            name="Cash"
            fill={GREEN}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </Frame>
    </div>
  );
}
