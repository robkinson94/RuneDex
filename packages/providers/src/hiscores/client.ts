import { normaliseRsn, rawHiscoresResponseSchema, type HiscoresSnapshot } from '@runedex/contracts';
import type { CircuitBreaker } from '../circuitBreaker';
import { ProviderError } from '../errors';
import type { FetchLike } from '../http';
import { createResilientGetter } from '../resilientGet';
import type { RetryOptions } from '../retry';
import { TtlCache } from '../ttlCache';
import { normaliseHiscores } from './normalise';

export const HISCORES_BASE_URL = 'https://secure.runescape.com/m=hiscore_oldschool';

/** Proposed TTL from SPEC §6. */
export const HISCORES_CACHE_TTL_MS = 15 * 60 * 1000;

const PROVIDER_NAME = 'Hiscores';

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

export function createHiscoresClient(options: HiscoresClientOptions): HiscoresClient {
  const baseUrl = options.baseUrl ?? HISCORES_BASE_URL;
  const cache =
    options.cache ??
    new TtlCache<HiscoresSnapshot>({ ttlMs: HISCORES_CACHE_TTL_MS, maxEntries: 500 });
  const now = options.now ?? (() => new Date());
  const getter = createResilientGetter({
    providerName: PROVIDER_NAME,
    userAgent: options.userAgent,
    ...(options.fetch && { fetch: options.fetch }),
    ...(options.timeoutMs !== undefined && { timeoutMs: options.timeoutMs }),
    ...(options.retry && { retry: options.retry }),
    ...(options.breaker && { breaker: options.breaker }),
  });

  return {
    async lookup(rsn) {
      const key = normaliseRsn(rsn);
      const hit = cache.get(key);
      if (hit) return { snapshot: hit, cached: true };

      const snapshot = await getter.getJson(
        `${baseUrl}/index_lite.json?player=${encodeURIComponent(rsn)}`,
        (json) => {
          const raw = rawHiscoresResponseSchema.safeParse(json);
          if (!raw.success) {
            throw new ProviderError('schemaChanged', 'Hiscores response shape changed', {
              cause: raw.error,
            });
          }
          return normaliseHiscores(raw.data, now());
        },
      );
      cache.set(key, snapshot);
      return { snapshot, cached: false };
    },
  };
}
