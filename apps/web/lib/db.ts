import { PrismaClient } from '@prisma/client';
import { assertSafeTestDatabase } from './dbSafety';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
  // eslint-disable-next-line no-var
  var prismaDirectGlobal: PrismaClient | undefined;
}

/**
 * Under Vitest ONLY (process.env.VITEST, set automatically by the test
 * runner itself — never true for `next dev` / `next build` / `next start`),
 * every query issued through the returned client is gated behind a
 * one-time check that it is actually connected to an explicitly
 * allowlisted, isolated test database — see lib/dbSafety.ts for exactly why
 * this exists. The check runs once per client per process (memoized in
 * `verified`) and always queries through the original, unwrapped `client`
 * — never through the extended client this function returns — so the
 * check's own query is never itself re-intercepted.
 */
export function withTestSafetyGuard<T extends PrismaClient>(
  client: T,
  label: string,
  connectionUrl: string | undefined,
): T {
  if (process.env.VITEST !== 'true') return client;

  let verified: Promise<void> | null = null;
  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          verified ??= assertSafeTestDatabase(client, label, connectionUrl);
          await verified;
          return query(args);
        },
      },
    },
  }) as unknown as T;
}

const dbBase = globalThis.prismaGlobal ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = dbBase;
}

export const db = withTestSafetyGuard(dbBase, 'db', process.env.DATABASE_URL);

/**
 * A second client, connected via DIRECT_URL instead of the pooled
 * DATABASE_URL — reserved for the narrow case of a genuinely multi-statement
 * Prisma *interactive* transaction (`$transaction(async (tx) => {...})`),
 * which needs one connection held open across several sequential queries.
 * Neon's pooled endpoint runs PgBouncer in transaction-pooling mode, which
 * doesn't support holding a connection across an interactive transaction
 * this way — DIRECT_URL bypasses the pooler entirely for exactly that case.
 *
 * Every other query in the app should keep using the default `db` export
 * above; this client exists ONLY for that narrow need, not as a general
 * alternative — a direct (non-pooled) connection doesn't scale to ordinary
 * per-request serverless query volume, which is exactly why the pooled `db`
 * client remains the default everywhere else.
 */
const dbDirectBase =
  globalThis.prismaDirectGlobal ??
  new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaDirectGlobal = dbDirectBase;
}

export const dbDirect = withTestSafetyGuard(dbDirectBase, 'dbDirect', process.env.DIRECT_URL);

/**
 * Neon's pooled connection endpoint occasionally rejects a query with a
 * transient connection error under cold starts or pool contention (see the
 * dbDirect comment above). One retry absorbs that transient case so a
 * caller only has to handle a genuine, persistent failure — never treat a
 * failed read as if it were a successful read that just came back empty
 * (see app/company/[ticker]/valuation/page.tsx for why that distinction
 * matters: a swallowed error there once looked identical to "no data
 * saved").
 */
export async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    return fn();
  }
}
