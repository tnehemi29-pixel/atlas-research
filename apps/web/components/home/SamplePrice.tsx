'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { SAMPLE_MODEL, impliedGrowth } from './impliedGrowth';

type SamplePrice = { price: number; setPrice: (p: number) => void; growth: number };

const Ctx = createContext<SamplePrice | null>(null);

/** One share price for the homepage's sample company, shared by the Retail
 * and Enterprise readings so both halves always show the same numbers. */
export function SamplePriceProvider({ children }: { children: ReactNode }) {
  const [price, setPrice] = useState(SAMPLE_MODEL.startPrice);
  return (
    <Ctx.Provider value={{ price, setPrice, growth: impliedGrowth(price) }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSamplePrice(): SamplePrice {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSamplePrice needs SamplePriceProvider');
  return v;
}

const pct = (g: number) => `${(g * 100).toFixed(1)}%`;

/** The Enterprise sample table. The price and implied-growth rows follow the
 * Retail slider. */
export function EnterpriseTable({ name }: { name: string }) {
  const { price, growth } = useSamplePrice();
  const rows: [string, string, string][] = [
    ['Share price', `$${price.toFixed(2)}`, 'Sample quote'],
    ['Revenue', '$48.2B', 'Item 8 · p. 41'],
    ['5-yr revenue CAGR', pct(SAMPLE_MODEL.pastGrowth), 'Item 8 · p. 41'],
    ['Operating margin', '7.9%', 'Item 7 · p. 28'],
    ['Implied growth', pct(growth), 'WACC 8.5% · g 2.5%'],
  ];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">
        Sample figures for {name} with the filing section each comes from
      </caption>
      <tbody className="divide-ink/10 divide-y">
        {rows.map(([label, value, source]) => (
          <tr key={label}>
            <th scope="row" className="text-ink/80 px-5 py-3 text-left font-normal">
              {label}
              <span className="bg-accent-soft text-accent mt-1 block w-fit rounded px-2 py-0.5 text-xs font-medium sm:hidden">
                {source}
              </span>
            </th>
            <td className="text-ink py-3 pl-2 pr-5 text-right align-top font-semibold tabular-nums sm:px-2 sm:align-middle">
              {value}
            </td>
            <td className="hidden px-5 py-3 text-right sm:table-cell">
              <span className="bg-accent-soft text-accent whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium">
                {source}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
