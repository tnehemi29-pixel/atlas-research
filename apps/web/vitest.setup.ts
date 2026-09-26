import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DB_SAFETY_OVERRIDE_ENV_VAR, findManagedHostConnectionVars } from './lib/dbSafety';

// Vitest doesn't get Next.js's automatic .env loading, and pulling in the
// `dotenv` package just for this is unnecessary — a handful of KEY="value"
// lines is all apps/web/.env ever holds.
function loadEnvFile(filePath: string): void {
  let content: string;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return; // .env is optional — CI can set real env vars directly instead.
  }

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);

    if (!(key in process.env)) process.env[key] = value;
  }
}

// Same precedence as Next.js: variables already in the environment win, then
// .env.local (this machine's local dev database — the same one `pnpm dev`
// uses), then .env. Loading .env.local first means a default `pnpm test` uses
// the local test database even though Turborepo's strict env mode may strip
// variables exported in the shell (see turbo.json's passThroughEnv), instead
// of silently falling through to whatever .env holds — which can be a
// production database.
loadEnvFile(path.resolve(__dirname, '.env.local'));
loadEnvFile(path.resolve(__dirname, '.env'));

// Fail fast, before any connection is opened, if the resolved database is a
// managed-cloud host. lib/db.ts's guard would refuse the operations anyway,
// but only after connecting to read current_database(); this stops earlier.
// Honors the same explicit override the guard does.
if (process.env[DB_SAFETY_OVERRIDE_ENV_VAR] !== '1') {
  const offending = findManagedHostConnectionVars(process.env);
  if (offending.length > 0) {
    throw new Error(
      `[db-safety] Refusing to start the test run: ${offending.join(' and ')} resolve to a managed-cloud Postgres host, ` +
        `not a local test database. Point them at your local erp_dev database — via apps/web/.env.local, or by exporting ` +
        `DATABASE_URL and DIRECT_URL (turbo.json passes them through to the test task). No connection was attempted.`,
    );
  }
}
