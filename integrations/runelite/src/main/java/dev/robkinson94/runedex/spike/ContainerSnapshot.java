package dev.robkinson94.runedex.spike;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Immutable copy of an item container's slots. Pure Java (no RuneLite types) so the diff logic
 * can be unit tested. Empty slots use item ID -1 and quantity 0, matching RuneLite's convention.
 */
final class ContainerSnapshot
{
	static final int EMPTY_ITEM_ID = -1;

	private final int[] itemIds;
	private final int[] quantities;

	ContainerSnapshot(int[] itemIds, int[] quantities)
	{
		if (itemIds.length != quantities.length)
		{
			throw new IllegalArgumentException("itemIds and quantities must be the same length");
		}
		this.itemIds = itemIds.clone();
		this.quantities = quantities.clone();
	}

	int size()
	{
		return itemIds.length;
	}

	int occupiedSlots()
	{
		int occupied = 0;
		for (int i = 0; i < itemIds.length; i++)
		{
			if (isOccupied(i))
			{
				occupied++;
			}
		}
		return occupied;
	}

	long totalQuantity()
	{
		long total = 0;
		for (int i = 0; i < itemIds.length; i++)
		{
			if (isOccupied(i))
			{
				total += quantities[i];
			}
		}
		return total;
	}

	/**
	 * Slot indices whose item or quantity differ from {@code previous}. A slot that exists in only
	 * one snapshot counts as changed. With no previous snapshot, every occupied slot is changed.
	 */
	List<Integer> changedSlots(ContainerSnapshot previous)
	{
		List<Integer> changed = new ArrayList<>();
		int slots = previous == null ? size() : Math.max(size(), previous.size());
		for (int i = 0; i < slots; i++)
		{
			int id = i < size() ? itemIds[i] : EMPTY_ITEM_ID;
			int quantity = i < size() ? quantities[i] : 0;
			int previousId = previous != null && i < previous.size() ? previous.itemIds[i] : EMPTY_ITEM_ID;
			int previousQuantity = previous != null && i < previous.size() ? previous.quantities[i] : 0;
			if (id != previousId || quantity != previousQuantity)
			{
				changed.add(i);
			}
		}
		return Collections.unmodifiableList(changed);
	}

	private boolean isOccupied(int slot)
	{
		return itemIds[slot] != EMPTY_ITEM_ID && quantities[slot] > 0;
	}
}
