package dev.robkinson94.runedex.spike;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class ContainerSnapshotTest
{
	private static final int E = ContainerSnapshot.EMPTY_ITEM_ID;

	@Test
	public void countsOccupiedSlotsAndQuantity()
	{
		ContainerSnapshot snapshot = new ContainerSnapshot(new int[]{995, E, 1511}, new int[]{1000, 0, 5});
		assertEquals(3, snapshot.size());
		assertEquals(2, snapshot.occupiedSlots());
		assertEquals(1005L, snapshot.totalQuantity());
	}

	@Test
	public void totalQuantityDoesNotOverflowInt()
	{
		ContainerSnapshot snapshot = new ContainerSnapshot(
			new int[]{995, 13204}, new int[]{Integer.MAX_VALUE, Integer.MAX_VALUE});
		assertEquals(2L * Integer.MAX_VALUE, snapshot.totalQuantity());
	}

	@Test
	public void firstSnapshotReportsOccupiedAndEmptyDifferencesFromNothing()
	{
		ContainerSnapshot snapshot = new ContainerSnapshot(new int[]{995, E}, new int[]{1, 0});
		assertEquals(Collections.singletonList(0), snapshot.changedSlots(null));
	}

	@Test
	public void detectsItemAndQuantityChanges()
	{
		ContainerSnapshot before = new ContainerSnapshot(new int[]{995, 1511, E}, new int[]{100, 1, 0});
		ContainerSnapshot after = new ContainerSnapshot(new int[]{995, E, 1513}, new int[]{150, 0, 1});
		assertEquals(Arrays.asList(0, 1, 2), after.changedSlots(before));
	}

	@Test
	public void unchangedContainersReportNoChanges()
	{
		ContainerSnapshot before = new ContainerSnapshot(new int[]{995, E}, new int[]{100, 0});
		ContainerSnapshot after = new ContainerSnapshot(new int[]{995, E}, new int[]{100, 0});
		assertTrue(after.changedSlots(before).isEmpty());
	}

	@Test
	public void handlesContainersThatGrow()
	{
		// Bank containers can change size between observations.
		ContainerSnapshot before = new ContainerSnapshot(new int[]{995}, new int[]{1});
		ContainerSnapshot after = new ContainerSnapshot(new int[]{995, 1511}, new int[]{1, 2});
		assertEquals(Collections.singletonList(1), after.changedSlots(before));
	}

	@Test(expected = IllegalArgumentException.class)
	public void rejectsMismatchedArrays()
	{
		new ContainerSnapshot(new int[]{1, 2}, new int[]{1});
	}
}
