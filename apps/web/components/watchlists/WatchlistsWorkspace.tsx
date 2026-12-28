'use client';

import { EmptyPanel, PageHeader, primaryButton } from '@/components/enterprise/ui';
import { useState } from 'react';
import Link from 'next/link';
import { createWatchlist, deleteWatchlist, type WatchlistListItem } from '@/lib/api/watchlists';
import { ApiError } from '@/lib/api/companies';

export function WatchlistsWorkspace({
  initialWatchlists,
}: {
  initialWatchlists: WatchlistListItem[];
}) {
  const [watchlists, setWatchlists] = useState(initialWatchlists);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createWatchlist(name.trim());
      setWatchlists((prev) => [...prev, { ...created, _count: { companies: 0 } }]);
      setName('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create watchlist.');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    setWatchlists((prev) => prev.filter((w) => w.id !== id));
    try {
      await deleteWatchlist(id);
    } catch {
      // best-effort — a page refresh will reconcile if this somehow failed
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader title="Watchlists">
        Group the companies you&apos;re researching however suits you: by sector, by idea, or by
        what to read next.
      </PageHeader>

      <form onSubmit={handleCreate} className="flex max-w-2xl gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="New watchlist name"
          placeholder="Name a new list, e.g. Long-term ideas"
          className="border-ink/15 bg-paper text-ink focus:border-accent focus:ring-accent/20 min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
        />
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className={`${primaryButton} shrink-0`}
        >
          {creating ? 'Creating…' : 'Create watchlist'}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}

      {watchlists.length === 0 ? (
        <div className="mt-8">
          <EmptyPanel title="Your first list goes here">
            Name a list above, then add companies to it. Their new filings, earnings and valuation
            changes will show up in your research feed.
          </EmptyPanel>
        </div>
      ) : (
        <ul className="border-ink/10 bg-paper divide-ink/10 mt-8 divide-y rounded-xl border px-5">
          {watchlists.map((w) => (
            <li key={w.id} className="flex items-center justify-between py-4">
              <Link href={`/watchlists/${w.id}`} className="text-ink hover:text-accent font-medium">
                {w.name}
                <span className="text-ink/60 ml-2 text-sm font-normal">
                  {w._count.companies} {w._count.companies === 1 ? 'company' : 'companies'}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => handleDelete(w.id)}
                className="text-ink/60 text-sm hover:text-red-700"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
