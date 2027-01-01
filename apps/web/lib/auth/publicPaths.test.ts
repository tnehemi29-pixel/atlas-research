import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isPublicPath } from './publicPaths';
import { middleware } from '../../middleware';
import { SESSION_COOKIE_NAME } from './session';

describe('isPublicPath', () => {
  it('opens the homepage, company research and auth routes to everyone', () => {
    for (const p of [
      '/',
      '/login',
      '/register/',
      '/api/v1/companies/search',
      '/api/v1/health',
      '/api/auth/login',
      '/api/auth/me',
      '/retail',
      '/retail/company/AAPL/valuation',
      '/company/AAPL',
      '/company/AAPL/filings/abc',
      '/api/v1/companies/AAPL/comps',
      '/api/v1/filings/abc',
      '/api/companies/AAPL/changes',
      '/api/integrity/AAPL',
      '/api/integrity/AAPL/claims',
    ]) {
      expect(isPublicPath(p)).toBe(true);
    }
  });

  it('keeps personal areas behind an account', () => {
    for (const p of [
      '/dashboard',
      '/portfolio',
      '/workspace/abc/notes',
      '/integrity',
      '/retail/admin/beta',
      '/api/portfolio',
      '/api/workspace/abc',
      '/api/integrity',
      '/api/integrity/issues/abc/resolve',
      '/api/v1/valuation-models/abc',
      '/loginx',
      '/companyx',
    ]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });
});

const req = (path: string, cookie?: string) =>
  new NextRequest(new URL(path, 'https://atlas.test'), {
    headers: cookie ? { cookie } : undefined,
  });

describe('middleware', () => {
  it('sends signed-out visitors to login and remembers where they were going', () => {
    const res = middleware(req('/watchlists/abc?sort=name'));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/login');
    expect(to.searchParams.get('next')).toBe('/watchlists/abc?sort=name');
  });

  it('answers signed-out API calls with 401 instead of a redirect', async () => {
    const res = middleware(req('/api/portfolio'));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/log in/i);
  });

  it('lets public paths and signed-in visitors through', () => {
    expect(middleware(req('/retail/company/AAPL')).headers.get('x-middleware-next')).toBe('1');
    expect(middleware(req('/')).headers.get('x-middleware-next')).toBe('1');
    expect(
      middleware(req('/api/v1/companies/search?q=apple')).headers.get('x-middleware-next'),
    ).toBe('1');
    expect(
      middleware(req('/dashboard', `${SESSION_COOKIE_NAME}=abc`)).headers.get('x-middleware-next'),
    ).toBe('1');
  });
});
