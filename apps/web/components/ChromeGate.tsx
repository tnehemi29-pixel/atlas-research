'use client';

import { usePathname } from 'next/navigation';

/** Hides the Enterprise app chrome on Atlas Retail pages, which have their
 * own navigation. The two products share one deployment and one login. */
export function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/retail')) return null;
  return <>{children}</>;
}
