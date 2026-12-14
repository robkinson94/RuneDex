package dev.robkinson94.runedex.sync;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import dev.robkinson94.runedex.sync.SyncScheduler.Category;
import java.util.Optional;
import org.junit.Test;

public class SyncSchedulerTest
{
	@Test
	public void snapshotsAreSentImmediatelyAndSupersedeDeltas()
	{
		SyncScheduler scheduler = new SyncScheduler();
		scheduler.markDirty(Category.INVENTORY, 0);
		scheduler.markDirty(Category.SNAPSHOT, 10);
		assertEquals(Optional.of(Category.SNAPSHOT), scheduler.next(10));
		scheduler.onSuccess();
		assertTrue(scheduler.pending().isEmpty());
	}

	@Test
	public void changesAreCoalesced()
	{
		SyncScheduler scheduler = started();
		scheduler.markDirty(Category.EQUIPMENT, 1_000);
		scheduler.markDirty(Category.INVENTORY, 1_900);
		assertFalse(scheduler.next(3_999).isPresent());
		assertEquals(Optional.of(Category.EQUIPMENT), scheduler.next(4_000));
		scheduler.onSuccess();
		assertEquals(Optional.of(Category.INVENTORY), scheduler.next(4_100));
	}

	@Test
	public void onlyOneRequestIsInFlight()
	{
		SyncScheduler scheduler = started();
		scheduler.markDirty(Category.INVENTORY, 0);
		scheduler.markDirty(Category.SKILLS, 0);
		assertTrue(scheduler.next(5_000).isPresent());
		assertFalse(scheduler.next(5_001).isPresent());
	}

	@Test
	public void heartbeatsWhenIdle()
	{
		SyncScheduler scheduler = started();
		assertFalse(scheduler.next(SyncScheduler.HEARTBEAT_MS - 1).isPresent());
		assertEquals(Optional.of(Category.HEARTBEAT), scheduler.next(SyncScheduler.HEARTBEAT_MS));
	}

	@Test
	public void noHeartbeatBeforeTheFirstSnapshot()
	{
		assertFalse(new SyncScheduler().next(10 * SyncScheduler.HEARTBEAT_MS).isPresent());
	}

	@Test
	public void retriesBackOffExponentiallyAndResendTheCategory()
	{
		SyncScheduler scheduler = started();
		scheduler.markDirty(Category.INVENTORY, 0);
		assertEquals(Optional.of(Category.INVENTORY), scheduler.next(5_000));
		scheduler.onRetryableFailure(Category.INVENTORY, 5_000);
		assertFalse(scheduler.next(5_000 + SyncScheduler.BASE_BACKOFF_MS - 1).isPresent());
		assertEquals(Optional.of(Category.INVENTORY), scheduler.next(5_000 + SyncScheduler.BASE_BACKOFF_MS));

		scheduler.onRetryableFailure(Category.INVENTORY, 10_000);
		assertFalse(scheduler.next(10_000 + 2 * SyncScheduler.BASE_BACKOFF_MS - 1).isPresent());
		assertTrue(scheduler.next(10_000 + 2 * SyncScheduler.BASE_BACKOFF_MS).isPresent());
	}

	@Test
	public void backoffIsCapped()
	{
		SyncScheduler scheduler = started();
		long now = 0;
		for (int i = 0; i < 20; i++)
		{
			scheduler.markDirty(Category.SNAPSHOT, now);
			now += SyncScheduler.MAX_BACKOFF_MS;
			assertTrue("attempt " + i, scheduler.next(now).isPresent());
			scheduler.onRetryableFailure(Category.SNAPSHOT, now);
		}
		assertTrue(scheduler.next(now + SyncScheduler.MAX_BACKOFF_MS).isPresent());
	}

	@Test
	public void permanentFailuresAreDropped()
	{
		SyncScheduler scheduler = started();
		scheduler.markDirty(Category.BANK, 0);
		assertEquals(Optional.of(Category.BANK), scheduler.next(5_000));
		scheduler.onPermanentFailure();
		assertTrue(scheduler.pending().isEmpty());
	}

	private static SyncScheduler started()
	{
		SyncScheduler scheduler = new SyncScheduler();
		scheduler.markDirty(Category.SNAPSHOT, 0);
		scheduler.next(0);
		scheduler.onSuccess();
		return scheduler;
	}
}
