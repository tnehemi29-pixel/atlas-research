import { describe, expect, it } from 'vitest';
import { AiQuotaError, AiRequestError, userFacingAiError } from './aiErrors';

describe('userFacingAiError', () => {
  it('gives a plain message per case and never the provider text', () => {
    expect(userFacingAiError(new AiQuotaError('x', 'daily'))).toMatch(/used up.*tomorrow/);
    expect(userFacingAiError(new AiQuotaError('Groq 429 org_123', 'provider'))).toMatch(
      /wait a minute/,
    );
    const generic = userFacingAiError(new AiRequestError('Gemini request failed (status 500)'));
    expect(generic).not.toMatch(/Gemini|500/);
  });

  it('keeps AiQuotaError catchable as AiRequestError', () => {
    expect(new AiQuotaError('x', 'daily')).toBeInstanceOf(AiRequestError);
  });
});
