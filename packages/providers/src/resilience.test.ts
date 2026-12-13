import { describe, expect, it, vi } from 'vitest';
import { CircuitBreaker } from './circuitBreaker';
import { backoffDelay, retryWithBackoff, type RetryOptions } from './retry';
import { TtlCache } from './ttlCache';

const noSleep: RetryOptions = {
  maxAttempts: 3,
  baseDelayMs: 100,
  maxDelayMs: 1_000,
  sleep: () => Promise.resolve(),
  random: () => 0.5,
};

describe('backoffDelay', () => {
  it('grows exponentially, is capped, and applies jitter', () => {
    const options = { ...noSleep, random: () => 1 };
    expect(backoffDelay(0, options)).toBe(100);
    expect(backoffDelay(2, options)).toBe(400);
    expect(backoffDelay(10, options)).toBe(1_000);
    expect(backoffDelay(2, { ...options, random: () => 0.25 })).toBe(100);
  });
});

describe('retryWithBackoff', () => {
  it('retries retryable failures then succeeds', async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('flaky'))
      .mockResolvedValue('ok');
    await expect(retryWithBackoff(operation, () => true, noSleep)).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('stops immediately on non-retryable errors', async () => {
    const operation = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('fatal'));
    await expect(retryWithBackoff(operation, () => false, noSleep)).rejects.toThrow('fatal');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('gives up after maxAttempts', async () => {
    const operation = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('down'));
    await expect(retryWithBackoff(operation, () => true, noSleep)).rejects.toThrow('down');
    expect(operation).toHaveBeenCalledTimes(3);
  });
});

describe('CircuitBreaker', () => {
  it('opens after the threshold, half-opens after cooldown, and closes on success', () => {
    let now = 0;
    const breaker = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 1_000, now: () => now });
    breaker.recordFailure();
    expect(breaker.state).toBe('closed');
    breaker.recordFailure();
    expect(breaker.state).toBe('open');
    expect(breaker.canRequest()).toBe(false);

    now = 1_000;
    expect(breaker.state).toBe('halfOpen');
    expect(breaker.canRequest()).toBe(true);

    breaker.recordSuccess();
    expect(breaker.state).toBe('closed');
  });

  it('re-opens if the half-open trial fails', () => {
    let now = 0;
    const breaker = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 1_000, now: () => now });
    breaker.recordFailure();
    now = 1_500;
    breaker.recordFailure();
    expect(breaker.state).toBe('open');
  });
});

describe('TtlCache', () => {
  it('expires entries after the TTL', () => {
    let now = 0;
    const cache = new TtlCache<number>({ ttlMs: 100, maxEntries: 10, now: () => now });
    cache.set('a', 1);
    now = 99;
    expect(cache.get('a')).toBe(1);
    now = 100;
    expect(cache.get('a')).toBeUndefined();
  });

  it('evicts the oldest entry beyond maxEntries', () => {
    const cache = new TtlCache<number>({ ttlMs: 1_000, maxEntries: 2 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.size).toBe(2);
  });
});
