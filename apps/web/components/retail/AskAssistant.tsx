'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardTitle } from './ui';
import { track } from '@/lib/retail/track';

interface Source {
  id: string;
  label: string;
  value: string;
}
interface Answer {
  answer: string;
  facts: Array<{ statement: string; source_ids: string[] }>;
  interpretation: string[];
  uncertainty: string[];
}

const SUGGESTIONS = [
  'Is revenue growing faster or slower than it used to?',
  'How much debt does the company have compared with its cash?',
  'What does today’s price assume about future growth?',
  'Which risk checks fired, and what do they mean?',
];

export function AskAssistant({
  ticker,
  aiConfigured,
  signedIn,
  allowed,
  dailyLimit,
  dataNotice = null,
}: {
  ticker: string;
  aiConfigured: boolean;
  signedIn: boolean;
  allowed: boolean;
  dailyLimit: number;
  dataNotice?: string | null;
}) {
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'asking' }
    | { status: 'error'; message: string }
    | { status: 'answered'; question: string; answer: Answer; sources: Source[] }
  >({ status: 'idle' });

  const disabledReason = !aiConfigured
    ? 'not-configured'
    : !signedIn
      ? 'signed-out'
      : !allowed
        ? 'plan'
        : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || disabledReason) return;
    setState({ status: 'asking' });
    track('ai_question', ticker);
    try {
      const res = await fetch(`/api/v1/retail/companies/${encodeURIComponent(ticker)}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState({ status: 'error', message: json.error ?? 'Something went wrong.' });
        return;
      }
      setState({ status: 'answered', question: q, answer: json.answer, sources: json.sources });
    } catch {
      setState({ status: 'error', message: 'Could not reach Atlas. Check your connection.' });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardTitle>Ask about {ticker}</CardTitle>
          {disabledReason === 'not-configured' && (
            <p className="mb-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
              The research assistant isn&apos;t switched on in this beta yet. You can see how it
              will work, but questions can&apos;t be sent, and live answers haven&apos;t been
              tested.
            </p>
          )}
          {disabledReason === 'signed-out' && (
            <p className="mb-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
              <Link
                href={`/login?next=${encodeURIComponent(`/retail/company/${ticker}/ask`)}`}
                className="font-medium text-emerald-700 hover:underline"
              >
                Sign in
              </Link>{' '}
              to ask questions.
            </p>
          )}
          {disabledReason === 'plan' && (
            <p className="mb-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
              The research assistant isn&apos;t included in your plan.
            </p>
          )}
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="ask" className="sr-only">
              Your question
            </label>
            <textarea
              id="ask"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={500}
              rows={3}
              disabled={Boolean(disabledReason)}
              placeholder="e.g. Why is free cash flow lower than net income?"
              className="w-full resize-none rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50"
            />
            {dataNotice && (
              <p data-testid="ai-data-notice" className="text-xs text-slate-500">
                {dataNotice}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                {question.length}/500 · Sent only when you press Ask
                {dailyLimit > 0 ? ` · up to ${dailyLimit} questions a day` : ''}
              </p>
              <button
                type="submit"
                disabled={Boolean(disabledReason) || !question.trim() || state.status === 'asking'}
                className="rounded-full bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-40"
              >
                {state.status === 'asking' ? 'Thinking…' : 'Ask'}
              </button>
            </div>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuestion(s)}
                disabled={Boolean(disabledReason)}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-emerald-600 hover:text-emerald-800 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        </Card>

        {state.status === 'error' && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            {state.message}
          </p>
        )}
        {state.status === 'answered' && <AnswerView {...state} />}
      </div>

      <Card>
        <CardTitle>How the assistant works</CardTitle>
        <ul className="space-y-2 text-sm text-slate-600">
          <li>
            It only sees {ticker}&apos;s filed numbers and the valuation figures shown in Atlas.
          </li>
          <li>
            Facts are listed with the data they came from. A statement it can&apos;t tie to that
            data is removed.
          </li>
          <li>Opinions are labeled as interpretation, separate from facts.</li>
          <li>It won&apos;t tell you to buy or sell.</li>
          <li>AI can still misread data. Check important numbers against the Financials tab.</li>
        </ul>
      </Card>
    </div>
  );
}

function AnswerView({
  question,
  answer,
  sources,
}: {
  question: string;
  answer: Answer;
  sources: Source[];
}) {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return (
    <Card>
      <p className="text-xs font-medium text-slate-500">You asked: {question}</p>
      <p className="mt-3 leading-relaxed text-slate-900">{answer.answer}</p>

      {answer.facts.length > 0 && (
        <section className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Facts from the data
          </h3>
          <ul className="mt-2 space-y-2">
            {answer.facts.map((f, i) => (
              <li key={i} className="text-sm">
                <p>{f.statement}</p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {f.source_ids.map((id) => {
                    const s = byId.get(id);
                    return (
                      <span
                        key={id}
                        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
                        title={s ? `${s.label}: ${s.value}` : id}
                      >
                        {s ? `${s.label}: ${s.value}` : id}
                      </span>
                    );
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {answer.interpretation.length > 0 && (
        <section className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Interpretation, not fact
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {answer.interpretation.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      )}
      {answer.uncertainty.length > 0 && (
        <section className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            What&apos;s uncertain
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
            {answer.uncertainty.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-5 text-xs text-slate-400">
        AI-generated from the data above. Not investment advice.
      </p>
    </Card>
  );
}
