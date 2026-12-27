'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { loginUser } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/companies';
import { Field, FormError, PasswordField, submitClass } from './fields';

export function LoginForm({ next, productName }: { next: string; productName: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await loginUser({ email, password });
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to log in. Please try again.');
      setSubmitting(false);
    }
  }

  const registerHref = `/register?next=${encodeURIComponent(next)}`;

  return (
    <>
      <h1 className="text-ink font-serif text-3xl font-semibold">Welcome back</h1>
      <p className="text-ink/70 mt-2">
        {productName ? `Log in to continue to ${productName}.` : 'Log in to Atlas Research.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field
          id="email"
          label="Email"
          type="email"
          required
          autoFocus
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <FormError message={error} />
        <button type="submit" disabled={submitting} className={submitClass}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="text-ink/70 border-ink/10 mt-8 border-t pt-6 text-sm">
        New to Atlas?{' '}
        <Link href={registerHref} className="text-accent font-semibold hover:underline">
          Create a free account
        </Link>
      </p>
    </>
  );
}
