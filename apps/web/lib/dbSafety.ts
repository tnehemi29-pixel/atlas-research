/**
 * Guards Vitest runs against accidentally mutating whatever database
 * DATABASE_URL/DIRECT_URL currently resolve to. This exists because
 * apps/web/.env (a local, untracked, machine-specific file — never
 * committed, never read by this module) can point those variables at the
 * real production Neon database; a developer who runs the test suite
 * without separately exporting local overrides would, without this guard,
 * have every integration test's real writes land on production. This
 * module is wired into lib/db.ts's exported clients, gated so it only ever
 * activates when process.env.VITEST is set (Vitest sets this itself) —
 * normal `next dev` / `next build` / `next start` never pay for or trigger
 * this check at all.
 *
 * Deliberately an allowlist of exact database names, not an attempt to
 * parse/guess "is this hostname safe" — a database's own reported identity
 * (`current_database()`), read directly off the live connection, is a much
 * harder thing to get wrong than a URL string a developer typed or a
 * substring match against a hostname.
 */

const SAFE_TEST_DATABASE_NAMES = new Set(['erp_dev']);

// Defense in depth, applied in addition to (never instead of) the allowlist
// above: even an allowlisted-looking database name should never live behind
// one of these managed-cloud-Postgres host patterns. Catches the case where
// someone points a local-sounding database name at a real cloud instance.
const KNOWN_MANAGED_HOST_PATTERNS: RegExp[] = [
  /\.neon\.tech([:/]|$)/i,
  /\.rds\.amazonaws\.com([:/]|$)/i,
  /\.render\.com([:/]|$)/i,
  /\.supabase\.co([:/]|$)/i,
  /\.cockroachlabs\.cloud([:/]|$)/i,
  /\.psdb\.cloud([:/]|$)/i,
];

/**
 * Names of the connection env vars (DATABASE_URL / DIRECT_URL) whose value
 * points at a known managed-cloud Postgres host. Pure — no I/O, and never
 * returns or logs the URL itself. This is the same host-pattern list the live
 * guard applies, exposed so vitest.setup.ts can refuse to start a test run
 * whose configured database is a managed cloud instance BEFORE any connection
 * is opened (the live guard below still runs afterwards, unchanged, as the
 * authoritative check on the database's own reported name).
 */
export function findManagedHostConnectionVars(env: Record<string, string | undefined>): string[] {
  return ['DATABASE_URL', 'DIRECT_URL'].filter((name) => {
    const value = env[name];
    return (
      Boolean(value) && KNOWN_MANAGED_HOST_PATTERNS.some((pattern) => pattern.test(value as string))
    );
  });
}

export interface DatabaseSafetyResult {
  safe: boolean;
  reason?: string;
}

/** Pure decision logic — no I/O — so it can be exhaustively unit tested
 * with fabricated inputs, including "what a production database looks
 * like," without ever actually connecting to one. */
export function checkDatabaseSafety(
  currentDatabaseName: string | null | undefined,
  connectionUrl: string | null | undefined,
): DatabaseSafetyResult {
  if (!currentDatabaseName) {
    return {
      safe: false,
      reason:
        'Could not determine the connected database name (current_database() returned nothing).',
    };
  }

  if (!SAFE_TEST_DATABASE_NAMES.has(currentDatabaseName)) {
    return {
      safe: false,
      reason: `Connected database "${currentDatabaseName}" is not on the explicit test-database allowlist (${[...SAFE_TEST_DATABASE_NAMES].join(', ')}).`,
    };
  }

  if (connectionUrl) {
    const matchedPattern = KNOWN_MANAGED_HOST_PATTERNS.find((pattern) =>
      pattern.test(connectionUrl),
    );
    if (matchedPattern) {
      return {
        safe: false,
        reason: `Database name "${currentDatabaseName}" is allowlisted, but the connection URL matches a known managed-cloud-Postgres host pattern (${matchedPattern}) — refusing out of caution.`,
      };
    }
  }

  return { safe: true };
}

/** The explicit, deliberate override an engineer can set to bypass this
 * guard — e.g. a CI environment that provisions an ephemeral database under
 * a name not on the allowlist. Named to make an accidental "oh I'll just
 * set this" far less likely than getting the allowlist right instead. */
export const DB_SAFETY_OVERRIDE_ENV_VAR = 'ERP_ALLOW_UNVERIFIED_TEST_DB';

export interface RawQueryClient {
  $queryRawUnsafe<T = unknown>(query: string): Promise<T>;
}

/**
 * Runs the actual check against a live connection: reads the database's own
 * reported name, and throws (refusing to proceed) unless it's safe.
 * `rawClient` must be the UNWRAPPED base client — never a client this same
 * guard has already been applied to, which would recurse into itself.
 */
export async function assertSafeTestDatabase(
  rawClient: RawQueryClient,
  label: string,
  connectionUrl: string | undefined,
): Promise<void> {
  if (process.env[DB_SAFETY_OVERRIDE_ENV_VAR] === '1') return;

  let currentDatabaseName: string | null = null;
  try {
    const rows = await rawClient.$queryRawUnsafe<Array<{ current_database: string }>>(
      'SELECT current_database()',
    );
    currentDatabaseName = rows[0]?.current_database ?? null;
  } catch (error) {
    throw new Error(
      `[db-safety] Refusing to let "${label}" run under the test suite: could not verify which database it is connected to ` +
        `(${error instanceof Error ? error.message : String(error)}). ` +
        `Set ${DB_SAFETY_OVERRIDE_ENV_VAR}=1 only if you have manually confirmed this is a safe, isolated test database.`,
    );
  }

  const result = checkDatabaseSafety(currentDatabaseName, connectionUrl);
  if (!result.safe) {
    throw new Error(
      `[db-safety] Refusing to let "${label}" run under the test suite: ${result.reason} ` +
        `This guard exists specifically because apps/web/.env can point at production — see lib/db.ts. ` +
        `If this really is an isolated test database, either use an allowlisted name or set ${DB_SAFETY_OVERRIDE_ENV_VAR}=1 to override deliberately.`,
    );
  }
}
