import { NextResponse, type NextRequest } from 'next/server';
import { isPublicPath } from '@/lib/auth/publicPaths';

/** The session cookie name, repeated here because middleware runs on the
 * Edge runtime and can't import lib/auth/session (it uses node:crypto). */
const SESSION_COOKIE = 'atlas_session';

/**
 * Personal areas (dashboard, portfolio, workspaces...) need an account;
 * company research is open, see isPublicPath. This only checks that a session cookie is present; each page and
 * API route still validates the session itself before reading user data.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname) || request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Please log in to continue.' }, { status: 401 });
  }

  const login = request.nextUrl.clone();
  login.pathname = '/login';
  login.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(login);
}

export const config = {
  // Skip Next.js internals and files with an extension (favicon, images).
  matcher: ['/((?!_next/|.*\\.[^/]+$).*)'],
};
