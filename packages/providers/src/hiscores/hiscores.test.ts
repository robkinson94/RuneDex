import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CircuitBreaker } from '../circuitBreaker';
import { ProviderError } from '../errors';
import type { FetchLike, FetchResponseLike } from '../http';
import type { RetryOptions } from '../retry';
import { createHiscoresClient } from './client';

// Synthetic fixtures in the verified index_lite.json shape. Never real player data.
function fixture(name: string): string {
  return readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8');
}

const FIXED_NOW = new Date('2026-12-13T12:00:00.000Z');
const fastRetry: RetryOptions = {
  maxAttempts: 3,
  baseDelayMs: 1,
  maxDelayMs: 1,
  sleep: () => Promise.resolve(),
};

function respond(status: number, body = ''): FetchResponseLike {
  return { status, text: () => Promise.resolve(body) };
}

function clientWith(fetchImpl: FetchLike, breaker?: CircuitBreaker) {
  return createHiscoresClient({
    userAgent: 'RuneDex-test/0.0.0 (test)',
    fetch: fetchImpl,
    retry: fastRetry,
    now: () => FIXED_NOW,
    ...(breaker && { breaker }),
  });
}

describe('Hiscores client', () => {
  it('normalises a ranked player by skill name', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('ranked.json')));
    const { snapshot, cached } = await clientWith(fetchImpl).lookup('Synthetic Hero');

    expect(cached).toBe(false);
    expect(snapshot.rsn).toBe('Synthetic Hero');
    expect(snapshot.fetchedAt).toBe(FIXED_NOW.toISOString());
    expect(snapshot.overall.rank).toBe(54321);
    expect(snapshot.skills.attack).toEqual({ rank: 10000, level: 99, xp: 13_034_554 });
    expect(snapshot.skills.sailing?.level).toBe(40);
    expect(Object.keys(snapshot.skills)).toHaveLength(24);
    expect(snapshot.unrecognisedSkills).toEqual([]);
  });

  it('sends the User-Agent and URL-encodes the name', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('ranked.json')));
    await clientWith(fetchImpl).lookup('Synthetic Hero');
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(
      'https://secure.runescape.com/m=hiscore_oldschool/index_lite.json?player=Synthetic%20Hero',
    );
    expect(init?.headers?.['User-Agent']).toBe('RuneDex-test/0.0.0 (test)');
  });

  it('treats unranked skills and overall as unknown, not level 1', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('unranked.json')));
    const { snapshot } = await clientWith(fetchImpl).lookup('Fresh Synth');

    expect(snapshot.overall).toEqual({ rank: null, level: null, xp: null });
    expect(snapshot.skills.attack).toEqual({ rank: null, level: null, xp: null });
    expect(snapshot.skills.hitpoints).toEqual({ rank: 12_991, level: 10, xp: 1_277 });
  });

  it('maps 404 to notFound without retrying', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(404, fixture('notFound.html')));
    await expect(clientWith(fetchImpl).lookup('Nobody')).rejects.toMatchObject({
      code: 'notFound',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('maps a malformed body to schemaChanged', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('malformed.json')));
    await expect(clientWith(fetchImpl).lookup('Broken Synth')).rejects.toMatchObject({
      code: 'schemaChanged',
    });
  });

  it('maps non-JSON 200 responses to schemaChanged', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, '<html></html>'));
    await expect(clientWith(fetchImpl).lookup('Synthetic Hero')).rejects.toMatchObject({
      code: 'schemaChanged',
    });
  });

  it('reports a missing known skill as schemaChanged', async () => {
    const ranked = JSON.parse(fixture('ranked.json')) as { skills: Array<{ name: string }> };
    ranked.skills = ranked.skills.filter((skill) => skill.name !== 'Sailing');
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, JSON.stringify(ranked)));
    await expect(clientWith(fetchImpl).lookup('Synthetic Hero')).rejects.toThrow(/Sailing/);
  });

  it('keeps unknown new skills as a drift signal instead of failing', async () => {
    const ranked = JSON.parse(fixture('ranked.json')) as {
      skills: Array<Record<string, unknown>>;
    };
    ranked.skills.push({ id: 25, name: 'Future Skill', rank: 1, level: 5, xp: 400 });
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, JSON.stringify(ranked)));
    const { snapshot } = await clientWith(fetchImpl).lookup('Synthetic Hero');
    expect(snapshot.unrecognisedSkills).toEqual(['Future Skill']);
  });

  it('retries 5xx responses then succeeds', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(respond(503))
      .mockResolvedValueOnce(respond(200, fixture('ranked.json')));
    await expect(clientWith(fetchImpl).lookup('Synthetic Hero')).resolves.toBeDefined();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('retries network errors, then reports unavailable', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockRejectedValue(new TypeError('fetch failed'));
    const error = await clientWith(fetchImpl)
      .lookup('Synthetic Hero')
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ code: 'unavailable' });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('maps 429 to rateLimited without retrying', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(429));
    await expect(clientWith(fetchImpl).lookup('Synthetic Hero')).rejects.toMatchObject({
      code: 'rateLimited',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('serves repeat lookups from cache, using the normalised name', async () => {
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('ranked.json')));
    const client = clientWith(fetchImpl);
    await client.lookup('Synthetic Hero');
    const second = await client.lookup('synthetic_hero');
    expect(second.cached).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('stops calling the provider while the circuit is open', async () => {
    const breaker = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 60_000 });
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(503));
    const client = clientWith(fetchImpl, breaker);
    await expect(client.lookup('Synthetic Hero')).rejects.toMatchObject({ code: 'unavailable' });
    const callsAfterFirst = fetchImpl.mock.calls.length;
    await expect(client.lookup('Synthetic Hero')).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetchImpl).toHaveBeenCalledTimes(callsAfterFirst);
  });

  it('does not count a missing player as a provider failure', async () => {
    const breaker = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 60_000 });
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(404));
    await expect(clientWith(fetchImpl, breaker).lookup('Nobody')).rejects.toMatchObject({
      code: 'notFound',
    });
    expect(breaker.state).toBe('closed');
  });
});

describe('Hiscores client circuit breaker and schema drift', () => {
  it('opens the circuit after repeated unrecognised responses', async () => {
    const breaker = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 60_000 });
    const fetchImpl = vi.fn<FetchLike>().mockResolvedValue(respond(200, fixture('malformed.json')));
    const client = clientWith(fetchImpl, breaker);

    await expect(client.lookup('Broken Synth')).rejects.toMatchObject({ code: 'schemaChanged' });
    await expect(client.lookup('Broken Synth')).rejects.toMatchObject({ code: 'schemaChanged' });
    expect(breaker.state).toBe('open');
    await expect(client.lookup('Broken Synth')).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
