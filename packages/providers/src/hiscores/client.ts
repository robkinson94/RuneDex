import { normaliseRsn, rawHiscoresResponseSchema, type HiscoresSnapshot } from '@runedex/contracts';
import { CircuitBreaker } from '../circuitBreaker';
import { ProviderError, isProviderError } from '../errors';
import { fetchWithTimeout, TimeoutError, type FetchLike } from '../http';
import { DEFAULT_RETRY, retryWithBackoff, type RetryOptions } from '../retry';
import { TtlCache } from '../ttlCache';
import { normaliseHiscores } from './normalise';

export const HISCORES_BASE_URL = 'https://secure.runescape.com/m=hiscore_oldschool';

/** Proposed TTL from SPEC §6. */
export const HISCORES_CACHE_TTL_MS = 15 * 60 * 1000;

export interface HiscoresClientOptions {
  userAgent: string;
  fetch?: FetchLike;
  baseUrl?: string;
  timeoutMs?: number;
  retry?: RetryOptions;
  breaker?: CircuitBreaker;
  cache?: TtlCache<HiscoresSnapshot>;
  now?: () => Date;
}

export interface HiscoresLookupResult {
  snapshot: HiscoresSnapshot;
  cached: boolean;
}

export interface HiscoresClient {
  lookup(rsn: string): Promise<HiscoresLookupResult>;
}

/** Transient failures worth retrying: timeouts, network errors and 5xx responses. */
class TransientHttpError extends Error {
  constructor(readonly status: number | null) {
    super(status === null ? 'Network error' : `Upstream responded ${status}`);
    this.name = 'TransientHttpError';
  }
}

function isRetryable(error: unknown): boolean {
  return error instanceof TransientHttpError || error instanceof TimeoutError;
}

export function createHiscoresClient(options: HiscoresClientOptions): HiscoresClient {
  const fetchImpl: FetchLike = options.fetch ?? fetch;
  const baseUrl = options.baseUrl ?? HISCORES_BASE_URL;
  const timeoutMs = options.timeoutMs ?? 5_000;
  const retry = options.retry ?? DEFAULT_RETRY;
  const breaker =
    options.breaker ?? new CircuitBreaker({ failureThreshold: 5, cooldownMs: 30_000 });
  const cache =
    options.cache ??
    new TtlCache<HiscoresSnapshot>({ ttlMs: HISCORES_CACHE_TTL_MS, maxEntries: 500 });
  const now = options.now ?? (() => new Date());

  async function requestOnce(rsn: string): Promise<string> {
    const url = `${baseUrl}/index_lite.json?player=${encodeURIComponent(rsn)}`;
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
    if (response.status === 404)
      throw new ProviderError('notFound', 'Player not found on the Hiscores');
    if (response.status === 429)
      throw new ProviderError('rateLimited', 'Hiscores rate limit reached');
    if (response.status >= 500) throw new TransientHttpError(response.status);
    throw new ProviderError('unavailable', `Unexpected Hiscores status ${response.status}`);
  }

  return {
    async lookup(rsn) {
      const key = normaliseRsn(rsn);
      const hit = cache.get(key);
      if (hit) return { snapshot: hit, cached: true };

      if (!breaker.canRequest()) {
        throw new ProviderError('unavailable', 'Hiscores circuit is open');
      }

      let body: string;
      try {
        body = await retryWithBackoff(() => requestOnce(rsn), isRetryable, retry);
      } catch (error) {
        // A missing player is a normal answer, not a provider fault.
        if (isProviderError(error) && error.code === 'notFound') {
          breaker.recordSuccess();
          throw error;
        }
        breaker.recordFailure();
        if (isProviderError(error)) throw error;
        throw new ProviderError('unavailable', 'Hiscores did not respond', { cause: error });
      }

      let json: unknown;
      try {
        json = JSON.parse(body);
      } catch (error) {
        breaker.recordFailure();
        throw new ProviderError('schemaChanged', 'Hiscores returned invalid JSON', {
          cause: error,
        });
      }

      const raw = rawHiscoresResponseSchema.safeParse(json);
      if (!raw.success) {
        breaker.recordFailure();
        throw new ProviderError('schemaChanged', 'Hiscores response shape changed', {
          cause: raw.error,
        });
      }

      let snapshot: HiscoresSnapshot;
      try {
        snapshot = normaliseHiscores(raw.data, now());
      } catch (error) {
        breaker.recordFailure();
        throw error;
      }
      breaker.recordSuccess();
      cache.set(key, snapshot);
      return { snapshot, cached: false };
    },
  };
}
