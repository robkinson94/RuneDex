package dev.robkinson94.runedex.spike;

import java.util.HashMap;
import java.util.Map;
import javax.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import net.runelite.api.Client;
import net.runelite.api.GameState;
import net.runelite.api.Item;
import net.runelite.api.ItemContainer;
import net.runelite.api.Player;
import net.runelite.api.events.GameStateChanged;
import net.runelite.api.events.GameTick;
import net.runelite.api.events.ItemContainerChanged;
import net.runelite.api.events.StatChanged;
import net.runelite.api.gameval.InventoryID;
import net.runelite.client.eventbus.Subscribe;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;

/**
 * RuneDex Stage 1 spike (SPEC §8, ADR-001). Development only: loads in developer mode, never
 * distributed. Read-only: it never sends input, changes menus, draws overlays or uses the network.
 * It logs observed client state at DEBUG so real API behaviour can be recorded in ADR-001.
 *
 * Privacy: the account hash value is never logged, only whether one is present. Containers are
 * logged as counts and changed slot indices, never full inventory or bank payloads.
 */
@Slf4j
@PluginDescriptor(
	name = "RuneDex Spike",
	description = "Development-only: logs observed client state to verify RuneLite APIs",
	developerPlugin = true
)
public class RuneDexSpikePlugin extends Plugin
{
	static final String LOG_PREFIX = "[RuneDex spike]";

	/** Value believed to mean "no account" (SPEC §7); this spike verifies it. */
	private static final long LOGGED_OUT_ACCOUNT_HASH = -1L;

	@Inject
	private Client client;

	private final Map<Integer, ContainerSnapshot> lastSnapshots = new HashMap<>();
	private boolean identityPending;
	private int statEventsSinceLogin;

	@Override
	protected void startUp()
	{
		log.info("{} started (read-only, no network)", LOG_PREFIX);
		logAccountHashState("startup");
	}

	@Override
	protected void shutDown()
	{
		lastSnapshots.clear();
		identityPending = false;
		log.info("{} stopped", LOG_PREFIX);
	}

	@Subscribe
	public void onGameStateChanged(GameStateChanged event)
	{
		GameState state = event.getGameState();
		log.debug("{} game state -> {}", LOG_PREFIX, state);

		if (state == GameState.LOGGED_IN)
		{
			// The local player and name are often not available yet; report on the next tick.
			identityPending = true;
		}
		else if (state == GameState.LOGIN_SCREEN)
		{
			log.debug("{} logged out; stat events this session: {}", LOG_PREFIX, statEventsSinceLogin);
			logAccountHashState("login screen");
			lastSnapshots.clear();
			statEventsSinceLogin = 0;
		}
	}

	@Subscribe
	public void onGameTick(GameTick tick)
	{
		if (!identityPending)
		{
			return;
		}
		Player player = client.getLocalPlayer();
		String name = player == null ? null : player.getName();
		if (name == null)
		{
			log.debug("{} local player name not available yet", LOG_PREFIX);
			return;
		}
		identityPending = false;
		log.debug("{} RSN observed: {}", LOG_PREFIX, name);
		logAccountHashState("logged in");
	}

	@Subscribe
	public void onItemContainerChanged(ItemContainerChanged event)
	{
		int containerId = event.getContainerId();
		String label = containerLabel(containerId);
		if (label == null)
		{
			return;
		}

		ContainerSnapshot snapshot = toSnapshot(event.getItemContainer());
		ContainerSnapshot previous = lastSnapshots.put(containerId, snapshot);
		int changed = snapshot.changedSlots(previous).size();

		if (containerId == InventoryID.BANK)
		{
			// Counts only: bank contents are never logged (CLAUDE.md).
			log.debug("{} bank observed: {} occupied of {} slots, first observation this session: {}",
				LOG_PREFIX, snapshot.occupiedSlots(), snapshot.size(), previous == null);
			return;
		}

		log.debug("{} {} changed: {} slots changed, {} occupied of {}, total quantity {}, game state {}",
			LOG_PREFIX, label, changed, snapshot.occupiedSlots(), snapshot.size(), snapshot.totalQuantity(),
			client.getGameState());
	}

	@Subscribe
	public void onStatChanged(StatChanged event)
	{
		statEventsSinceLogin++;
		log.debug("{} stat {}: level {} (boosted {}), xp {}", LOG_PREFIX,
			event.getSkill().getName(), event.getLevel(), event.getBoostedLevel(), event.getXp());
	}

	private void logAccountHashState(String when)
	{
		long hash = client.getAccountHash();
		// Never log the value itself: it is a personal identifier (SPEC §7, §14).
		log.debug("{} account hash at {}: present={}, equalsMinusOne={}",
			LOG_PREFIX, when, hash != LOGGED_OUT_ACCOUNT_HASH, hash == LOGGED_OUT_ACCOUNT_HASH);
	}

	private static String containerLabel(int containerId)
	{
		switch (containerId)
		{
			case InventoryID.INV:
				return "inventory";
			case InventoryID.WORN:
				return "equipment";
			case InventoryID.BANK:
				return "bank";
			default:
				return null;
		}
	}

	private static ContainerSnapshot toSnapshot(ItemContainer container)
	{
		Item[] items = container.getItems();
		int[] ids = new int[items.length];
		int[] quantities = new int[items.length];
		for (int i = 0; i < items.length; i++)
		{
			ids[i] = items[i].getId();
			quantities[i] = items[i].getQuantity();
		}
		return new ContainerSnapshot(ids, quantities);
	}
}
