'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerUser } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/companies';
import { Field, FormError, PasswordField, submitClass } from './fields';

export function RegisterForm({ next, productName }: { next: string; productName: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await registerUser({
        email,
        password,
        name: name.trim() || undefined,
        inviteCode: inviteCode.trim() || undefined,
      });
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to register. Please try again.');
      setSubmitting(false);
    }
  }

  const loginHref = `/login?next=${encodeURIComponent(next)}`;

  return (
    <>
      <h1 className="text-ink font-serif text-3xl font-semibold">Create your free account</h1>
      <p className="text-ink/70 mt-2">One account opens Atlas Retail and Atlas Enterprise.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field
          id="name"
          label="Name"
          optional
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          id="password"
          label="Password"
          hint="At least 8 characters."
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <details className="group text-sm">
          <summary className="text-ink/70 hover:text-ink cursor-pointer select-none font-medium">
            Have an invite code?
          </summary>
          <div className="mt-3">
            <Field
              id="inviteCode"
              label="Invite code"
              optional
              type="text"
              autoComplete="off"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
          </div>
        </details>
        <FormError message={error} />
        <button type="submit" disabled={submitting} className={submitClass}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
        <p className="text-ink/60 text-xs leading-relaxed">
          Atlas is a research and education tool, not investment advice.
        </p>
      </form>

      <p className="text-ink/70 border-ink/10 mt-8 border-t pt-6 text-sm">
        Already have an account?{' '}
        <Link href={loginHref} className="text-accent font-semibold hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
