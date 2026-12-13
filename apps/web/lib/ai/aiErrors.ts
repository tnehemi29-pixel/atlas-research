/** Errors shared by every AI provider adapter. Callers catch these, never a
 * provider SDK's own error types, so switching provider changes no route. */

export class AiNotConfiguredError extends Error {
  constructor(message = 'No AI provider is configured') {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    public readonly sourceError?: unknown,
  ) {
    super(message);
    this.name = 'AiRequestError';
  }
}

/** The provider's rate limit or Atlas's own daily budget was hit. A subclass
 * of AiRequestError so older catch blocks still handle it; newer ones check
 * for it first to return 429 with a clear message. */
export class AiQuotaError extends AiRequestError {
  constructor(
    message: string,
    /** 'daily' = Atlas's free-tier budget for today is used up;
     * 'provider' = the provider refused for now (per-minute limit). */
    public readonly kind: 'daily' | 'provider',
    public readonly retryAfterSeconds: number | null = null,
    sourceError?: unknown,
  ) {
    super(message, sourceError);
    this.name = 'AiQuotaError';
  }
}

/** Plain-language message for a user. Never includes provider error text,
 * which can contain request ids, model names or account details. */
export function userFacingAiError(error: AiRequestError): string {
  if (error instanceof AiQuotaError) {
    return error.kind === 'daily'
      ? "Today's free AI allowance for the beta has been used up. Please try again tomorrow."
      : 'The assistant is busy right now. Please wait a minute and try again.';
  }
  return 'The assistant could not answer just now. Please try again.';
}
