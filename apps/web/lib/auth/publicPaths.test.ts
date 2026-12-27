import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isPublicPath } from './publicPaths';
import { middleware } from '../../middleware';
import { SESSION_COOKIE_NAME } from './session';

describe('isPublicPath', () => {
  it('allows the homepage, search, health and auth routes', () => {
    for (const p of [
      '/',
      '/login',
      '/register/',
      '/api/v1/companies/search',
      '/api/v1/health',
      '/api/auth/login',
      '/api/auth/me',
    ]) {
      expect(isPublicPath(p)).toBe(true);
    }
  });

  it('keeps every feature behind an account', () => {
    for (const p of [
      '/retail',
      '/retail/company/AAPL',
      '/company/AAPL',
      '/dashboard',
      '/workspace',
      '/api/v1/companies/AAPL',
      '/api/v1/companies/search/extra',
      '/api/v1/retail/companies/AAPL/ask',
      '/loginx',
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
    const res = middleware(req('/retail/company/AAPL?tab=valuation'));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/login');
    expect(to.searchParams.get('next')).toBe('/retail/company/AAPL?tab=valuation');
  });

  it('answers signed-out API calls with 401 instead of a redirect', async () => {
    const res = middleware(req('/api/v1/companies/AAPL'));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/log in/i);
  });

  it('lets public paths and signed-in visitors through', () => {
    expect(middleware(req('/')).headers.get('x-middleware-next')).toBe('1');
    expect(
      middleware(req('/api/v1/companies/search?q=apple')).headers.get('x-middleware-next'),
    ).toBe('1');
    expect(
      middleware(req('/dashboard', `${SESSION_COOKIE_NAME}=abc`)).headers.get('x-middleware-next'),
    ).toBe('1');
  });
});
