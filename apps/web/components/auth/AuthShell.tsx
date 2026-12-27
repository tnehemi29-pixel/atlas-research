import type { ReactNode } from 'react';
import { FilingSheet } from '@/components/home/FilingSheet';

export type AuthProduct = 'retail' | 'enterprise' | null;

/** Which product a post-login path belongs to, for the side panel's copy. */
export function productFor(next: string): AuthProduct {
  if (next.startsWith('/retail')) return 'retail';
  if (next === '/') return null;
  return 'enterprise';
}

const PANEL: Record<'retail' | 'enterprise' | 'both', { title: string; body: string }> = {
  retail: {
    title: 'Atlas Retail',
    body: 'Plain-English company research for individual investors: what a business earns, what it may be worth, and what its price assumes.',
  },
  enterprise: {
    title: 'Atlas Enterprise',
    body: 'The analyst desk: filings, models, comparables and reviewed cases, with every figure traced to its page.',
  },
  both: {
    title: 'One account, both products',
    body: 'Atlas Retail explains a company in plain English. Atlas Enterprise shows every figure with its source. Your free account opens both.',
  },
};

/** Two-column page for login and sign-up: the form on the left, and on wide
 * screens a panel showing what the visitor is signing in to. */
export function AuthShell({ product, children }: { product: AuthProduct; children: ReactNode }) {
  const panel = PANEL[product ?? 'both'];
  const retail = product === 'retail';
  return (
    <main className="grid min-h-[calc(100vh-57px)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-14 sm:py-20">
        <div className="w-full max-w-sm">{children}</div>
      </div>
      <aside
        aria-label={`About ${panel.title}`}
        className={`hidden flex-col justify-center gap-10 px-12 py-16 lg:flex xl:px-20 ${
          retail ? 'bg-emerald-900 font-sans text-white' : 'bg-accent-soft text-ink'
        }`}
      >
        <div className="max-w-md">
          <p
            className={
              retail ? 'text-3xl font-semibold tracking-tight' : 'font-serif text-3xl font-semibold'
            }
          >
            {panel.title}
          </p>
          <p className={`mt-3 leading-relaxed ${retail ? 'text-emerald-100' : 'text-ink/70'}`}>
            {panel.body}
          </p>
        </div>
        <div className="max-w-md">
          <FilingSheet onDark={retail} />
        </div>
      </aside>
    </main>
  );
}
