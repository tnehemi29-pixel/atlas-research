'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { retailRouteInfo } from '@/lib/retail/routeInfo';
import { track } from '@/lib/retail/track';

/** Records one view event per Retail page visit and renders the quick
 * feedback button. Mounted once in the Retail layout. */
export function BetaInstrumentation() {
  const pathname = usePathname() ?? '/retail';
  const info = retailRouteInfo(pathname);

  useEffect(() => {
    if (info.event) track(info.event, info.ticker);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return <QuickFeedback key={pathname} page={info.page} ticker={info.ticker} />;
}

type Clarity = 'confusing' | 'okay' | 'clear';

function QuickFeedback({ page, ticker }: { page: string; ticker: string | null }) {
  const [open, setOpen] = useState(false);
  const [clarity, setClarity] = useState<Clarity | null>(null);
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function send() {
    if (!clarity) return;
    setStatus('sending');
    const res = await fetch('/api/v1/retail/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'quick',
        page,
        ticker,
        answers: { clarity },
        comment: comment.trim() || null,
      }),
    }).catch(() => null);
    setStatus(res?.ok ? 'sent' : 'error');
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl justify-end px-4 pb-6 sm:px-6 md:fixed md:bottom-4 md:right-4 md:z-50 md:w-auto md:p-0 print:hidden">
      {open ? (
        <div
          role="dialog"
          aria-label="Page feedback"
          className="w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="flex items-start justify-between">
            <p className="text-sm font-semibold">Was this page clear?</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="text-slate-500 hover:text-slate-700"
            >
              ×
            </button>
          </div>
          {status === 'sent' ? (
            <p className="mt-3 text-sm text-emerald-700">
              Thanks. For a few more questions, take the{' '}
              <Link href="/retail/feedback" className="font-medium underline">
                2-minute survey
              </Link>
              .
            </p>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {(['confusing', 'okay', 'clear'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={clarity === c}
                    onClick={() => setClarity(c)}
                    className={`rounded-full border px-2 py-1.5 text-xs font-medium capitalize ${
                      clarity === c
                        ? 'border-emerald-800 bg-emerald-800 text-white'
                        : 'border-slate-300 text-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={2000}
                rows={3}
                aria-label="What was confusing or missing? (optional)"
                placeholder="What was confusing or missing? (optional)"
                className="mt-3 w-full resize-none rounded-xl border border-slate-300 p-2 text-sm outline-none focus:border-emerald-600"
              />
              <p className="mt-1 text-xs text-slate-500">
                Please don&apos;t include personal details.
              </p>
              <button
                type="button"
                onClick={send}
                disabled={!clarity || status === 'sending'}
                className="mt-2 w-full rounded-full bg-emerald-800 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                {status === 'sending' ? 'Sending…' : 'Send'}
              </button>
              {status === 'error' && (
                <p className="mt-2 text-xs text-rose-700">Couldn&apos;t send. Try again.</p>
              )}
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full bg-emerald-800 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-emerald-900"
        >
          Feedback
        </button>
      )}
    </div>
  );
}
