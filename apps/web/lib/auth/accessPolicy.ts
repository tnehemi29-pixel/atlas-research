import { timingSafeEqual } from 'node:crypto';

/**
 * Who may create an account, and who may use the costly Enterprise AI tools.
 * Both read server-side environment variables and fail closed in production,
 * so a deploy that forgets them can't expose paid API calls to strangers.
 */

type Env = Record<string, string | undefined>;

export type RegistrationCheck =
  | { allowed: true }
  | { allowed: false; reason: 'closed' | 'badCode' };

/** `REGISTRATION_OPEN=true` lets anyone sign up, with no code. Otherwise,
 * in production, registration needs `REGISTRATION_INVITE_CODE` to be set
 * and the visitor to enter it; if the variable is missing, registration is
 * closed. Outside production it is open unless a code is set. */
export function checkRegistration(
  inviteCode: string | undefined,
  env: Env = process.env,
): RegistrationCheck {
  if (registrationIsOpen(env)) return { allowed: true };
  const expected = env.REGISTRATION_INVITE_CODE?.trim();
  if (!expected) {
    return env.NODE_ENV === 'production' ? { allowed: false, reason: 'closed' } : { allowed: true };
  }
  const given = (inviteCode ?? '').trim();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  return ok ? { allowed: true } : { allowed: false, reason: 'badCode' };
}

function registrationIsOpen(env: Env): boolean {
  return env.REGISTRATION_OPEN?.trim().toLowerCase() === 'true';
}

/** True when the deployment asks visitors for an invite code. */
export function registrationNeedsCode(env: Env = process.env): boolean {
  if (registrationIsOpen(env)) return false;
  return Boolean(env.REGISTRATION_INVITE_CODE?.trim()) || env.NODE_ENV === 'production';
}

function emailList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export type EnterpriseAiAccess = 'unlimited' | 'capped' | 'none';

/** Enterprise AI (filing analysis, memos, workspace assistant) sends large
 * prompts. Emails listed in `ENTERPRISE_AI_EMAILS` get it with only the
 * hourly AI limit. A `*` entry opens it to every signed-in user, each held
 * to a daily cap (`ENTERPRISE_AI_DAILY_LIMIT`). With the variable unset,
 * nobody can use it. The Retail assistant has its own plan quota and is not
 * affected. */
export function enterpriseAiAccess(email: string, env: Env = process.env): EnterpriseAiAccess {
  const list = emailList(env.ENTERPRISE_AI_EMAILS);
  if (list.includes(email.trim().toLowerCase())) return 'unlimited';
  if (list.includes('*')) return 'capped';
  return 'none';
}

export function canUseEnterpriseAi(email: string, env: Env = process.env): boolean {
  return enterpriseAiAccess(email, env) !== 'none';
}

export const DEFAULT_ENTERPRISE_AI_DAILY_LIMIT = 3;

/** Daily Enterprise AI requests per user when access comes from `*`. */
export function enterpriseAiDailyLimit(env: Env = process.env): number {
  const n = Number(env.ENTERPRISE_AI_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_ENTERPRISE_AI_DAILY_LIMIT;
}
