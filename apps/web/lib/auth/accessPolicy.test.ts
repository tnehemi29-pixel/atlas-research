import { describe, expect, it } from 'vitest';
import { canUseEnterpriseAi, checkRegistration, registrationNeedsCode } from './accessPolicy';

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
