import { describe, expect, it } from 'vitest';
import {
  canUseEnterpriseAi,
  checkRegistration,
  enterpriseAiAccess,
  enterpriseAiDailyLimit,
  registrationNeedsCode,
} from './accessPolicy';

describe('checkRegistration', () => {
  it('is closed in production when no invite code is configured', () => {
    expect(checkRegistration(undefined, { NODE_ENV: 'production' })).toEqual({
      allowed: false,
      reason: 'closed',
    });
    expect(registrationNeedsCode({ NODE_ENV: 'production' })).toBe(true);
  });

  it('is open in development when no code is configured', () => {
    expect(checkRegistration(undefined, { NODE_ENV: 'development' })).toEqual({ allowed: true });
    expect(registrationNeedsCode({ NODE_ENV: 'development' })).toBe(false);
  });

  it('requires the exact code when one is configured', () => {
    const env = { NODE_ENV: 'production', REGISTRATION_INVITE_CODE: 'atlas-beta-7' };
    expect(checkRegistration('atlas-beta-7', env)).toEqual({ allowed: true });
    expect(checkRegistration(' atlas-beta-7 ', env)).toEqual({ allowed: true });
    expect(checkRegistration('atlas-beta-8', env)).toEqual({ allowed: false, reason: 'badCode' });
    expect(checkRegistration('', env)).toEqual({ allowed: false, reason: 'badCode' });
    expect(checkRegistration(undefined, env)).toEqual({ allowed: false, reason: 'badCode' });
  });
});

describe('canUseEnterpriseAi', () => {
  it('nobody when the list is unset', () => {
    expect(canUseEnterpriseAi('a@example.test', {})).toBe(false);
  });
  it('matches listed emails case-insensitively', () => {
    const env = { ENTERPRISE_AI_EMAILS: 'Owner@Example.test, b@example.test' };
    expect(canUseEnterpriseAi('owner@example.test', env)).toBe(true);
    expect(canUseEnterpriseAi('B@example.test', env)).toBe(true);
    expect(canUseEnterpriseAi('c@example.test', env)).toBe(false);
  });
});

describe('open registration', () => {
  it('lets anyone sign up in production when REGISTRATION_OPEN is true', () => {
    const env = { NODE_ENV: 'production', REGISTRATION_OPEN: 'true' };
    expect(checkRegistration(undefined, env)).toEqual({ allowed: true });
    expect(registrationNeedsCode(env)).toBe(false);
  });
  it('ignores the invite code when registration is open', () => {
    const env = {
      NODE_ENV: 'production',
      REGISTRATION_OPEN: 'TRUE',
      REGISTRATION_INVITE_CODE: 'x',
    };
    expect(checkRegistration('wrong', env)).toEqual({ allowed: true });
  });
  it('stays closed for any other value', () => {
    const env = { NODE_ENV: 'production', REGISTRATION_OPEN: 'yes' };
    expect(checkRegistration(undefined, env)).toEqual({ allowed: false, reason: 'closed' });
  });
});

describe('enterpriseAiAccess', () => {
  it('gives listed emails unlimited access and everyone else a cap under *', () => {
    const env = { ENTERPRISE_AI_EMAILS: 'owner@example.test, *' };
    expect(enterpriseAiAccess('Owner@example.test', env)).toBe('unlimited');
    expect(enterpriseAiAccess('stranger@example.test', env)).toBe('capped');
    expect(canUseEnterpriseAi('stranger@example.test', env)).toBe(true);
  });
  it('gives nobody access without a list', () => {
    expect(enterpriseAiAccess('a@example.test', {})).toBe('none');
  });
  it('defaults the daily cap to 3 and reads a valid override', () => {
    expect(enterpriseAiDailyLimit({})).toBe(3);
    expect(enterpriseAiDailyLimit({ ENTERPRISE_AI_DAILY_LIMIT: '5' })).toBe(5);
    expect(enterpriseAiDailyLimit({ ENTERPRISE_AI_DAILY_LIMIT: '0' })).toBe(3);
    expect(enterpriseAiDailyLimit({ ENTERPRISE_AI_DAILY_LIMIT: 'abc' })).toBe(3);
  });
});
