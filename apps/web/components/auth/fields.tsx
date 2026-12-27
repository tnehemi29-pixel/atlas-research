'use client';

import { useState, type InputHTMLAttributes } from 'react';

export const inputClass =
  'border-ink/30 bg-paper text-ink placeholder:text-ink/50 focus:border-accent focus:ring-accent/20 mt-1.5 w-full rounded-lg border px-3.5 py-3 text-base outline-none focus:ring-2';

export function Field({
  id,
  label,
  hint,
  optional,
  ...input
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="text-ink text-sm font-semibold">
        {label} {optional && <span className="text-ink/60 font-normal">(optional)</span>}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-ink/60 mt-1.5 text-xs">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField({
  id,
  label,
  hint,
  autoComplete,
  value,
  onChange,
  minLength,
}: {
  id: string;
  label: string;
  hint?: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="text-ink text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${inputClass} pr-16`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          className="text-ink/70 hover:text-ink focus-visible:outline-accent absolute right-2 top-1/2 mt-[3px] -translate-y-1/2 rounded px-2 py-1 text-sm font-medium focus-visible:outline focus-visible:outline-2"
        >
          {shown ? 'Hide' : 'Show'}
          <span className="sr-only"> password</span>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-ink/60 mt-1.5 text-xs">
          {hint}
        </p>
      )}
    </div>
  );
}

export const submitClass =
  'bg-accent hover:bg-ink focus-visible:outline-accent w-full rounded-lg px-4 py-3 text-base font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60';

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
    >
      {message}
    </p>
  );
}
