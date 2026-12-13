import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { FetchLike, FetchResponseLike } from '../http';
import type { RetryOptions } from '../retry';
import { createPricesWikiClient, normaliseItemMapping } from './client';

// Synthetic fixture in the verified /mapping shape.
const mapping = readFileSync(new URL('./__fixtures__/mapping.json', import.meta.url), 'utf8');
const fastRetry: RetryOptions = {
  maxAttempts: 2,
  baseDelayMs: 1,
  maxDelayMs: 1,
  sleep: () => Promise.resolve(),
};

function respond(status: number, body = ''): FetchResponseLike {
  return { status, text: () => Promise.resolve(body) };
}

describe('Prices wiki client', () => {
  it('requests the v2 bulk mapping with the User-Agent and normalises items', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, mapping));
    const client = createPricesWikiClient({
      userAgent: 'RuneDex-test (test)',
      fetch: fetchImpl,
      retry: fastRetry,
    });
    const { items, skipped } = await client.fetchItemMapping();

    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('https://prices.runescape.wiki/api/v2/osrs/mapping');
    expect(init?.headers?.['User-Agent']).toBe('RuneDex-test (test)');
    expect(skipped).toBe(0);
    expect(items.map((item) => item.id)).toEqual([9000, 9001, 9002]);
    expect(items[1]).toEqual({
      id: 9001,
      name: 'Synthetic sword',
      examine: 'A synthetic test sword.',
      members: false,
      value: 100,
      highAlch: 60,
      lowAlch: 40,
      buyLimit: 100,
    });
  });

  it('keeps missing numbers as unknown rather than zero', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, mapping));
    const { items } = await createPricesWikiClient({
      userAgent: 'test',
      fetch: fetchImpl,
    }).fetchItemMapping();
    expect(items[0]).toMatchObject({ highAlch: null, lowAlch: null, buyLimit: null, value: 1 });
  });

  it('retries server errors', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(respond(502))
      .mockResolvedValueOnce(respond(200, mapping));
    const client = createPricesWikiClient({
      userAgent: 'test',
      fetch: fetchImpl,
      retry: fastRetry,
    });
    await expect(client.fetchItemMapping()).resolves.toBeDefined();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('normaliseItemMapping', () => {
  const valid = JSON.parse(mapping) as unknown[];

  it('skips a few malformed or duplicate rows', () => {
    const rows = [
      ...Array.from({ length: 98 }, (_, i) => ({ ...(valid[0] as object), id: i + 1 })),
    ];
    rows.push({ id: 'bad' } as never, { ...(valid[0] as object), id: 1 });
    const result = normaliseItemMapping(rows);
    expect(result.items).toHaveLength(98);
    expect(result.skipped).toBe(2);
  });

  it('treats widespread malformed rows as a format change', () => {
    expect(() => normaliseItemMapping([...valid, { id: 'bad' }])).toThrow(/format changed/);
  });

  it.each([[{}], [[]], ['text']])('rejects a non-array or empty body: %j', (body) => {
    expect(() => normaliseItemMapping(body)).toThrow();
  });
});
