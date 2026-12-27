/** Pages and API routes a visitor can use without an account. */
const PUBLIC_EXACT = new Set([
  '/',
  '/login',
  '/register',
  '/api/v1/companies/search',
  '/api/v1/health',
]);

export function isPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PUBLIC_EXACT.has(path) || path.startsWith('/api/auth/');
}
