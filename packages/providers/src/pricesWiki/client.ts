import { rawItemMappingSchema, type RawItemMapping, type ReferenceItem } from '@runedex/contracts';
import { z } from 'zod';
import type { CircuitBreaker } from '../circuitBreaker';
import { ProviderError } from '../errors';
import type { FetchLike } from '../http';
import { createResilientGetter } from '../resilientGet';
import type { RetryOptions } from '../retry';

/** v2 is current; v1 "may be removed" (Real-time Prices page, revised 9 November 2026). */
export const PRICES_WIKI_BASE_URL = 'https://prices.runescape.wiki/api/v2/osrs';

const PROVIDER_NAME = 'OSRS Wiki prices';

/** Tolerate a few malformed rows, but treat widespread failures as a format change. */
export const MAX_INVALID_ITEM_FRACTION = 0.02;

export interface PricesWikiClientOptions {
  userAgent: string;
  fetch?: FetchLike;
  baseUrl?: string;
  timeoutMs?: number;
  retry?: RetryOptions;
  breaker?: CircuitBreaker;
}

export interface ItemMappingResult {
  items: ReferenceItem[];
  /** Rows skipped because they did not match the expected shape. */
  skipped: number;
}

export interface PricesWikiClient {
  /** All tradeable item metadata in one bulk request (the API asks for bulk, not per-item). */
  fetchItemMapping(): Promise<ItemMappingResult>;
}

function toReferenceItem(raw: RawItemMapping): ReferenceItem {
  return {
    id: raw.id,
    name: raw.name,
    examine: raw.examine,
    members: raw.members,
    value: raw.value ?? null,
    highAlch: raw.highalch ?? null,
    lowAlch: raw.lowalch ?? null,
    buyLimit: raw.limit ?? null,
  };
}

/** Validates rows individually so one odd item cannot block the whole refresh. */
export function normaliseItemMapping(json: unknown): ItemMappingResult {
  const rows = z.array(z.unknown()).min(1).safeParse(json);
  if (!rows.success) {
    throw new ProviderError('schemaChanged', 'Item mapping is not a non-empty array');
  }

  const items: ReferenceItem[] = [];
  const seen = new Set<number>();
  let skipped = 0;
  for (const row of rows.data) {
    const parsed = rawItemMappingSchema.safeParse(row);
    if (!parsed.success || seen.has(parsed.data.id)) {
      skipped += 1;
      continue;
    }
    seen.add(parsed.data.id);
    items.push(toReferenceItem(parsed.data));
  }

  if (skipped / rows.data.length > MAX_INVALID_ITEM_FRACTION) {
    throw new ProviderError(
      'schemaChanged',
      `Item mapping format changed: ${skipped} of ${rows.data.length} rows not recognised`,
    );
  }
  items.sort((a, b) => a.id - b.id);
  return { items, skipped };
}

export function createPricesWikiClient(options: PricesWikiClientOptions): PricesWikiClient {
  const baseUrl = options.baseUrl ?? PRICES_WIKI_BASE_URL;
  const getter = createResilientGetter({
    providerName: PROVIDER_NAME,
    userAgent: options.userAgent,
    timeoutMs: options.timeoutMs ?? 15_000,
    ...(options.fetch && { fetch: options.fetch }),
    ...(options.retry && { retry: options.retry }),
    ...(options.breaker && { breaker: options.breaker }),
  });

  return {
    fetchItemMapping: () => getter.getJson(`${baseUrl}/mapping`, normaliseItemMapping),
  };
}
