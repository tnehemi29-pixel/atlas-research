'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MOST_USEFUL_OPTIONS, SURVEY_QUESTIONS } from '@/lib/retail/betaShared';
import { Card } from './ui';

type Scale = 1 | 2 | 3 | 4 | 5;

function ScaleInput({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Scale | null;
  onChange: (v: Scale) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="mt-2 flex gap-2">
      {([1, 2, 3, 4, 5] as const).map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          onClick={() => onChange(n)}
          className={`h-10 w-10 rounded-full border text-sm font-medium ${
            value === n
              ? 'border-emerald-800 bg-emerald-800 text-white'
              : 'border-slate-300 hover:border-slate-500'
          }`}
        >
          {n}
        </button>
      ))}
      <span className="ml-2 self-center text-xs text-slate-500">
        1 = not at all, 5 = completely
      </span>
    </div>
  );
}

const field =
  'mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-emerald-600';

export function BetaSurvey() {
  const [comprehension, setComprehension] = useState<Scale | null>(null);
  const [independence, setIndependence] = useState<'yes' | 'partly' | 'no' | null>(null);
  const [valuationExplain, setValuationExplain] = useState('');
  const [mostUseful, setMostUseful] = useState<string>('');
  const [confusing, setConfusing] = useState('');
  const [wanted, setWanted] = useState('');
  const [aiUseful, setAiUseful] = useState<Scale | null>(null);
  const [aiNotUsed, setAiNotUsed] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    const answers = {
      comprehension,
      independence,
      valuationExplain: valuationExplain.trim() || null,
      mostUseful: mostUseful || null,
      confusing: confusing.trim() || null,
      wanted: wanted.trim() || null,
      aiUseful: aiNotUsed ? null : aiUseful,
      aiNotUsed,
    };
    const res = await fetch('/api/v1/retail/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'survey', page: '/retail/feedback', answers }),
    }).catch(() => null);
    setStatus(res?.ok ? 'sent' : 'error');
  }

  if (status === 'sent') {
    return (
      <Card>
        <p className="font-semibold">Thank you.</p>
        <p className="mt-1 text-sm text-slate-600">Your answers were saved.</p>
        <Link
          href="/retail"
          className="mt-4 inline-block text-sm font-medium text-emerald-700 hover:underline"
        >
          Back to Atlas Retail
        </Link>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <p className="text-sm font-medium">{SURVEY_QUESTIONS.comprehension}</p>
        <ScaleInput
          name="Understanding of estimated value"
          value={comprehension}
          onChange={setComprehension}
        />
      </Card>
      <Card>
        <p className="text-sm font-medium">{SURVEY_QUESTIONS.independence}</p>
        <div className="mt-2 flex gap-2">
          {(['yes', 'partly', 'no'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={independence === v}
              onClick={() => setIndependence(v)}
              className={`rounded-full border px-4 py-1.5 text-sm capitalize ${
                independence === v
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-slate-300'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </Card>
      <Card>
        <label htmlFor="q-explain" className="text-sm font-medium">
          {SURVEY_QUESTIONS.valuationExplain}
        </label>
        <textarea
          id="q-explain"
          rows={2}
          maxLength={1000}
          value={valuationExplain}
          onChange={(e) => setValuationExplain(e.target.value)}
          className={field}
        />
      </Card>
      <Card>
        <label htmlFor="q-useful" className="text-sm font-medium">
          {SURVEY_QUESTIONS.mostUseful}
        </label>
        <select
          id="q-useful"
          value={mostUseful}
          onChange={(e) => setMostUseful(e.target.value)}
          className={field}
        >
          <option value="">Choose one</option>
          {MOST_USEFUL_OPTIONS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </Card>
      <Card>
        <label htmlFor="q-confusing" className="text-sm font-medium">
          {SURVEY_QUESTIONS.confusing}
        </label>
        <textarea
          id="q-confusing"
          rows={3}
          maxLength={1000}
          value={confusing}
          onChange={(e) => setConfusing(e.target.value)}
          className={field}
        />
      </Card>
      <Card>
        <label htmlFor="q-wanted" className="text-sm font-medium">
          {SURVEY_QUESTIONS.wanted}
        </label>
        <textarea
          id="q-wanted"
          rows={3}
          maxLength={1000}
          value={wanted}
          onChange={(e) => setWanted(e.target.value)}
          className={field}
        />
      </Card>
      <Card>
        <p className="text-sm font-medium">{SURVEY_QUESTIONS.aiUseful}</p>
        {!aiNotUsed && (
          <ScaleInput name="Usefulness of the assistant" value={aiUseful} onChange={setAiUseful} />
        )}
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={aiNotUsed}
            onChange={(e) => setAiNotUsed(e.target.checked)}
          />
          I didn&apos;t use it
        </label>
      </Card>
      <p className="text-xs text-slate-500">
        Every question is optional. Please don&apos;t include personal details. If you are signed
        in, your answers are linked to your account so we can follow up on bugs; nothing else about
        you is collected.
      </p>
      {status === 'error' && (
        <p className="text-sm text-rose-700">Couldn&apos;t send. Please try again.</p>
      )}
      <button
        type="submit"
        disabled={status === 'sending'}
        className="rounded-full bg-emerald-800 px-6 py-2.5 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
      >
        {status === 'sending' ? 'Sending…' : 'Send answers'}
      </button>
    </form>
  );
}
