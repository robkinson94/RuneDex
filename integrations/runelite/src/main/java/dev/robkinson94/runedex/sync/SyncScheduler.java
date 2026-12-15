package dev.robkinson94.runedex.sync;

import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;

/**
 * Decides what to send and when. Pure (time is passed in) so it can be unit tested.
 * <ul>
 * <li>Changes are coalesced for {@link #COALESCE_MS} so one action (which fires several events)
 * becomes one upload (SPEC §8: coalesce bursts).</li>
 * <li>One request is in flight at a time, so uploads arrive in order.</li>
 * <li>A pending snapshot supersedes partial updates, which it already contains.</li>
 * <li>Failures back off exponentially up to {@link #MAX_BACKOFF_MS}; the latest state is resent.</li>
 * </ul>
 */
final class SyncScheduler
{
	enum Category
	{
		SNAPSHOT,
		EQUIPMENT,
		INVENTORY,
		SKILLS,
		BANK,
		QUESTS,
		HEARTBEAT
	}

	static final long COALESCE_MS = 3_000;
	static final long HEARTBEAT_MS = 60_000;
	static final long BASE_BACKOFF_MS = 2_000;
	static final long MAX_BACKOFF_MS = 60_000;

	private final EnumSet<Category> dirty = EnumSet.noneOf(Category.class);
	private long firstDirtyAt = -1;
	private long lastSentAt = -1;
	private long retryNotBefore;
	private int consecutiveFailures;
	private boolean inFlight;

	void markDirty(Category category, long now)
	{
		if (dirty.isEmpty())
		{
			firstDirtyAt = now;
		}
		dirty.add(category);
	}

	/** The next category to send now, if any. Marks the request as in flight. */
	Optional<Category> next(long now)
	{
		if (inFlight || now < retryNotBefore)
		{
			return Optional.empty();
		}

		if (dirty.contains(Category.SNAPSHOT))
		{
			// Snapshots are sent immediately and already include inventory, equipment and skills.
			dirty.removeAll(EnumSet.of(Category.SNAPSHOT, Category.INVENTORY, Category.EQUIPMENT, Category.SKILLS));
			return start(Category.SNAPSHOT, now);
		}

		if (!dirty.isEmpty() && now - firstDirtyAt >= COALESCE_MS)
		{
			Category category = dirty.iterator().next();
			dirty.remove(category);
			if (dirty.isEmpty())
			{
				firstDirtyAt = -1;
			}
			return start(category, now);
		}

		if (lastSentAt >= 0 && now - lastSentAt >= HEARTBEAT_MS)
		{
			return start(Category.HEARTBEAT, now);
		}
		return Optional.empty();
	}

	void onSuccess()
	{
		inFlight = false;
		consecutiveFailures = 0;
		retryNotBefore = 0;
	}

	/** A retryable failure: the category is queued again after an exponential backoff. */
	void onRetryableFailure(Category category, long now)
	{
		inFlight = false;
		consecutiveFailures++;
		long backoff = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS << Math.min(consecutiveFailures - 1, 10));
		retryNotBefore = now + backoff;
		if (category != Category.HEARTBEAT)
		{
			markDirty(category, now - COALESCE_MS);
		}
	}

	/** A permanent failure (for example, consent not given): drop the category. */
	void onPermanentFailure()
	{
		inFlight = false;
	}

	boolean hasStarted()
	{
		return lastSentAt >= 0;
	}

	Set<Category> pending()
	{
		return EnumSet.copyOf(dirty);
	}

	void reset()
	{
		dirty.clear();
		firstDirtyAt = -1;
		lastSentAt = -1;
		retryNotBefore = 0;
		consecutiveFailures = 0;
		inFlight = false;
	}

	private Optional<Category> start(Category category, long now)
	{
		inFlight = true;
		lastSentAt = now;
		return Optional.of(category);
	}
}
