/** Pages and API routes a visitor can use without an account. */
const PUBLIC_EXACT = new Set(['/', '/login', '/register', '/api/v1/health']);

/**
 * Company research is open to everyone, so a shared link just works. Routes
 * under these paths that save anything or call an AI provider check for an
 * account themselves.
 */
const PUBLIC_SECTIONS = [
  '/retail',
  '/company',
  '/api/auth',
  '/api/companies',
  '/api/v1/companies',
  '/api/v1/earnings',
  '/api/v1/filings',
  '/api/v1/reports',
  '/api/v1/retail',
];

/** /api/integrity/AAPL and its details, but not the all-company list or the
 * routes that change an issue. */
const COMPANY_INTEGRITY = /^\/api\/integrity\/(?!issues(?:\/|$))[^/]+(?:\/[^/]+)?$/;

export function isPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/retail/admin' || path.startsWith('/retail/admin/')) return false;
  return (
    PUBLIC_EXACT.has(path) ||
    PUBLIC_SECTIONS.some((s) => path === s || path.startsWith(`${s}/`)) ||
    COMPANY_INTEGRITY.test(path)
  );
}
