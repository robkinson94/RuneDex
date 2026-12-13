export type ProviderErrorCode = 'notFound' | 'rateLimited' | 'unavailable' | 'schemaChanged';

/** Typed failure from an external provider adapter. Messages never include player data. */
export class ProviderError extends Error {
  readonly code: ProviderErrorCode;

  constructor(code: ProviderErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ProviderError';
    this.code = code;
  }
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof ProviderError;
}
