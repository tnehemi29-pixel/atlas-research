/** Returns a same-site path to send the user to after login, or the fallback.
 * Only plain relative paths are accepted ("/retail/..."), never "//host" or
 * "/\host" (which browsers treat as another origin) or absolute URLs. */
export function safeNextPath(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}

export function nextFromLocation(fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return safeNextPath(new URLSearchParams(window.location.search).get('next'), fallback);
}
