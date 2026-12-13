import { CircuitBreaker } from './circuitBreaker';
import { ProviderError, isProviderError } from './errors';
import { fetchWithTimeout, TimeoutError, type FetchLike } from './http';
import { DEFAULT_RETRY, retryWithBackoff, type RetryOptions } from './retry';

export interface ResilientGetterOptions {
  /** Provider name used in error messages (never player data). */
  providerName: string;
  userAgent: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  retry?: RetryOptions;
  breaker?: CircuitBreaker;
}

/** Validates parsed JSON. Throw (ideally a `schemaChanged` ProviderError) when it does not fit. */
export type JsonParser<T> = (json: unknown) => T;

export interface ResilientGetter {
  /**
   * GET a URL, parse the 200 body as JSON and validate it. Success is recorded only after
   * validation, so persistent schema drift opens the circuit breaker like any other failure.
   */
  getJson<T>(url: string, parse: JsonParser<T>): Promise<T>;
}

/** Transient failures worth retrying: network errors and 5xx responses. */
class TransientHttpError extends Error {
  constructor(readonly status: number | null) {
    super(status === null ? 'Network error' : `Upstream responded ${status}`);
    this.name = 'TransientHttpError';
  }
}

function isRetryable(error: unknown): boolean {
  return error instanceof TransientHttpError || error instanceof TimeoutError;
}

/**
 * Shared request policy for external providers (SPEC §6): User-Agent, timeout, retry with
 * exponential backoff and full jitter, and a circuit breaker. 404 and 429 are not retried.
 */
export function createResilientGetter(options: ResilientGetterOptions): ResilientGetter {
  const fetchImpl: FetchLike = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5_000;
  const retry = options.retry ?? DEFAULT_RETRY;
  const breaker =
    options.breaker ?? new CircuitBreaker({ failureThreshold: 5, cooldownMs: 30_000 });
  const name = options.providerName;

  async function requestOnce(url: string): Promise<string> {
    let response;
    try {
      response = await fetchWithTimeout(
        fetchImpl,
        url,
        { headers: { 'User-Agent': options.userAgent, Accept: 'application/json' } },
        timeoutMs,
      );
    } catch (error) {
      if (error instanceof TimeoutError) throw error;
      throw new TransientHttpError(null);
    }
    if (response.status === 200) return response.text();
    if (response.status === 404) throw new ProviderError('notFound', `${name}: not found`);
    if (response.status === 429) throw new ProviderError('rateLimited', `${name}: rate limited`);
    if (response.status >= 500) throw new TransientHttpError(response.status);
    throw new ProviderError('unavailable', `${name}: unexpected status ${response.status}`);
  }

  return {
    async getJson(url, parse) {
      if (!breaker.canRequest()) {
        throw new ProviderError('unavailable', `${name}: circuit is open`);
      }
      let body: string;
      try {
        body = await retryWithBackoff(() => requestOnce(url), isRetryable, retry);
      } catch (error) {
        // A missing resource is a normal answer, not a provider fault.
        if (isProviderError(error) && error.code === 'notFound') {
          breaker.recordSuccess();
          throw error;
        }
        breaker.recordFailure();
        if (isProviderError(error)) throw error;
        throw new ProviderError('unavailable', `${name}: did not respond`, { cause: error });
      }

      try {
        const json: unknown = JSON.parse(body);
        const result = parse(json);
        breaker.recordSuccess();
        return result;
      } catch (error) {
        breaker.recordFailure();
        if (isProviderError(error)) throw error;
        throw new ProviderError('schemaChanged', `${name}: response not recognised`, {
          cause: error,
        });
      }
    },
  };
}
