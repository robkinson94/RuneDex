package dev.robkinson94.runedex.sync;

/**
 * Strictly increasing message sequence, based on wall-clock milliseconds so it keeps increasing
 * across plugin restarts. The server ignores any sequence at or below the last one it accepted.
 */
final class SequenceGenerator
{
	private long last;

	synchronized long next(long nowMillis)
	{
		last = Math.max(last + 1, nowMillis);
		return last;
	}
}
