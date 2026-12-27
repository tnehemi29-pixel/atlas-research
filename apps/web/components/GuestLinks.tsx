'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { safeNextPath } from '@/lib/utils/safeNext';

const LOGIN = 'text-ink/60 hover:text-ink text-sm font-medium';
const SIGNUP = 'bg-accent rounded-lg px-3 py-1.5 text-sm font-medium text-white';

/** Header Log in / Sign up for signed-out visitors. On the auth pages they
 * keep the visitor's `next`, and the current page carries aria-current. */
export function GuestLinks() {
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get('next');
  const next = raw ? safeNextPath(raw, '') : '';
  const q = next ? `?next=${encodeURIComponent(next)}` : '';
  return <GuestLinksView pathname={pathname} query={q} />;
}

export function GuestLinksView({
  pathname = '',
  query = '',
}: {
  pathname?: string;
  query?: string;
}) {
  const onLogin = pathname === '/login';
  const onRegister = pathname === '/register';
  return (
    <>
      <Link
        href={`/login${query}`}
        aria-current={onLogin ? 'page' : undefined}
        className={`${LOGIN} ${onLogin ? 'text-ink underline underline-offset-4' : ''}`}
      >
        Log in
      </Link>
      <Link
        href={`/register${query}`}
        aria-current={onRegister ? 'page' : undefined}
        className={SIGNUP}
      >
        Sign up
      </Link>
    </>
  );
}
