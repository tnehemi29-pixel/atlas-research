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

/** In production, registration needs `REGISTRATION_INVITE_CODE` to be set
 * and the visitor to enter it. If the variable is missing, registration is
 * closed. Outside production it is open unless a code is set. */
export function checkRegistration(
  inviteCode: string | undefined,
  env: Env = process.env,
): RegistrationCheck {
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

/** True when the deployment asks visitors for an invite code. */
export function registrationNeedsCode(env: Env = process.env): boolean {
  return Boolean(env.REGISTRATION_INVITE_CODE?.trim()) || env.NODE_ENV === 'production';
}

function emailList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Enterprise AI (filing analysis, memos, workspace assistant) sends large
 * prompts. It is limited to `ENTERPRISE_AI_EMAILS`; with the variable unset,
 * nobody can use it. The Retail assistant has its own plan quota and is not
 * affected. */
export function canUseEnterpriseAi(email: string, env: Env = process.env): boolean {
  return emailList(env.ENTERPRISE_AI_EMAILS).includes(email.trim().toLowerCase());
}
