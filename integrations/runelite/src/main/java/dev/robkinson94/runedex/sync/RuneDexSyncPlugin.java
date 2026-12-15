package dev.robkinson94.runedex.sync;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.inject.Provides;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;
import javax.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import net.runelite.api.ChatMessageType;
import net.runelite.api.Client;
import net.runelite.api.GameState;
import net.runelite.api.Item;
import net.runelite.api.ItemContainer;
import net.runelite.api.Player;
import net.runelite.api.Quest;
import net.runelite.api.Skill;
import net.runelite.api.events.GameStateChanged;
import net.runelite.api.events.GameTick;
import net.runelite.api.events.ItemContainerChanged;
import net.runelite.api.events.StatChanged;
import net.runelite.api.gameval.InventoryID;
import net.runelite.client.callback.ClientThread;
import net.runelite.client.config.ConfigManager;
import net.runelite.client.eventbus.Subscribe;
import net.runelite.client.events.ConfigChanged;
import net.runelite.client.game.ItemManager;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.ResponseBody;

/**
 * RuneDex Stage 2 sync proof of concept (SPEC §8, ADR-001). Development only: loads in developer
 * mode and is never distributed until the Plugin Hub question is answered.
 *
 * Read-only towards the game: it never sends input, changes menus or draws anything. With explicit
 * pairing and per-category consent, it uploads inventory, equipment, skills, bank contents and
 * quest states to the RuneDex ingest endpoint. It never writes to Firestore directly, and never logs the device
 * token, the account hash or item payloads.
 *
 * Threading: all sync state is touched only on the client thread. HTTP runs on OkHttp's pool via
 * enqueue(), and responses hop back with ClientThread#invoke.
 */
@Slf4j
@PluginDescriptor(
	name = "RuneDex Sync",
	description = "Development-only: syncs consented character data to RuneDex",
	developerPlugin = true
)
public class RuneDexSyncPlugin extends Plugin
{
	static final String PLUGIN_VERSION = "0.1.0";
	private static final MediaType JSON = MediaType.parse("application/json; charset=utf-8");
	private static final long LOGGED_OUT_ACCOUNT_HASH = -1L;

	@Inject
	private Client client;

	@Inject
	private ClientThread clientThread;

	@Inject
	private ConfigManager configManager;

	@Inject
	private RuneDexSyncConfig config;

	@Inject
	private OkHttpClient httpClient;

	@Inject
	private Gson gson;

	@Inject
	private ItemManager itemManager;

	private final SessionTracker sessions = new SessionTracker();
	private final SyncScheduler scheduler = new SyncScheduler();
	private final SequenceGenerator sequences = new SequenceGenerator();

	/** Account hash for the current session, read only while logged in (never logged). */
	private long sessionAccountHash = LOGGED_OUT_ACCOUNT_HASH;
	private String sessionRsn;
	/** Paused after ACCOUNT_MISMATCH / ACCOUNT_ALREADY_LINKED until the next session. */
	private boolean pausedForSession;
	private boolean snapshotNeeded;
	private JsonArray latestBank;
	private Call pendingCall;
	private static final int MAX_PENDING_MESSAGES = 5;
	/** About 30 seconds; reading every quest state is a few hundred cheap client scripts. */
	static final int QUEST_CHECK_TICKS = 50;
	private int ticksUntilQuestCheck;
	/** The last quest states queued for sending, so only changes are uploaded. */
	private JsonArray latestQuests;
	private boolean questConsentNoticeShown;
	private final List<String> pendingMessages = new ArrayList<>();

	@Provides
	RuneDexSyncConfig provideConfig(ConfigManager configManager)
	{
		return configManager.getConfig(RuneDexSyncConfig.class);
	}

	@Override
	protected void startUp()
	{
		if (config.installationId().isEmpty())
		{
			configManager.setConfiguration(RuneDexSyncConfig.GROUP, RuneDexSyncConfig.INSTALLATION_ID,
				UUID.randomUUID().toString());
		}
		log.info("RuneDex sync started (paired: {})", isPaired());
	}

	@Override
	protected void shutDown()
	{
		if (pendingCall != null)
		{
			pendingCall.cancel();
			pendingCall = null;
		}
		sessions.reset();
		scheduler.reset();
		clearSession();
		log.info("RuneDex sync stopped");
	}

	// ----- Pairing -------------------------------------------------------------------------

	@Subscribe
	public void onConfigChanged(ConfigChanged event)
	{
		if (!RuneDexSyncConfig.GROUP.equals(event.getGroup()))
		{
			return;
		}
		String key = event.getKey();
		if (RuneDexSyncConfig.PAIRING_CODE.equals(key) || RuneDexSyncConfig.SYNC_ENABLED.equals(key))
		{
			clientThread.invoke(this::tryRedeemPairingCode);
		}
	}

	private void tryRedeemPairingCode()
	{
		String code = config.pairingCode().trim();
		if (code.isEmpty() || !config.syncEnabled())
		{
			return;
		}
		if (!(config.shareInventory() || config.shareEquipment() || config.shareSkills() || config.shareBank()
			|| config.shareQuests()))
		{
			chat("Choose at least one thing to share before pairing.");
			return;
		}
		JsonObject body = SyncPayloads.pairRequest(code, config.installationId(), PLUGIN_VERSION,
			config.shareInventory(), config.shareEquipment(), config.shareSkills(), config.shareBank(),
			config.shareQuests());
		post("/v1/pair", body, null, response -> {
			String token = response.has("deviceToken") ? response.get("deviceToken").getAsString() : "";
			if (token.isEmpty())
			{
				chat("Pairing failed. Create a new code in the app.");
				return;
			}
			configManager.setConfiguration(RuneDexSyncConfig.GROUP, RuneDexSyncConfig.DEVICE_TOKEN, token);
			configManager.unsetConfiguration(RuneDexSyncConfig.GROUP, RuneDexSyncConfig.PAIRING_CODE);
			chat("Paired with RuneDex. Log in to start syncing.");
			if (sessions.isActive())
			{
				requestSnapshot();
			}
		}, (status, code1) -> {
			configManager.unsetConfiguration(RuneDexSyncConfig.GROUP, RuneDexSyncConfig.PAIRING_CODE);
			chat(pairingFailureMessage(code1));
		});
	}

	private static String pairingFailureMessage(String code)
	{
		switch (code)
		{
			case "PAIRING_CODE_INVALID":
				return "That pairing code was not recognised. Create a new one in the app.";
			case "PAIRING_CODE_EXPIRED":
				return "That pairing code has expired. Create a new one in the app.";
			case "RATE_LIMITED":
				return "Too many pairing attempts. Please wait a few minutes.";
			default:
				return "Pairing failed. Please try again.";
		}
	}

	// ----- Game events ---------------------------------------------------------------------

	@Subscribe
	public void onGameStateChanged(GameStateChanged event)
	{
		switch (sessions.onGameState(event.getGameState()))
		{
			case SESSION_STARTED:
				pausedForSession = false;
				requestSnapshot();
				break;
			case SESSION_ENDED:
				sendLogout();
				scheduler.reset();
				clearSession();
				break;
			default:
				break;
		}
	}

	@Subscribe
	public void onItemContainerChanged(ItemContainerChanged event)
	{
		if (!sessions.isActive() || snapshotNeeded)
		{
			// The snapshot will include the latest containers.
			return;
		}
		long now = System.currentTimeMillis();
		switch (event.getContainerId())
		{
			case InventoryID.INV:
				if (config.shareInventory())
				{
					scheduler.markDirty(SyncScheduler.Category.INVENTORY, now);
				}
				break;
			case InventoryID.WORN:
				if (config.shareEquipment())
				{
					scheduler.markDirty(SyncScheduler.Category.EQUIPMENT, now);
				}
				break;
			case InventoryID.BANK:
				if (config.shareBank())
				{
					latestBank = slotsOf(event.getItemContainer());
					scheduler.markDirty(SyncScheduler.Category.BANK, now);
				}
				break;
			default:
				break;
		}
	}

	@Subscribe
	public void onStatChanged(StatChanged event)
	{
		if (sessions.isActive() && !snapshotNeeded && config.shareSkills())
		{
			scheduler.markDirty(SyncScheduler.Category.SKILLS, System.currentTimeMillis());
		}
	}

	@Subscribe
	public void onGameTick(GameTick tick)
	{
		if (!pendingMessages.isEmpty())
		{
			flushPendingMessages();
		}
		if (!sessions.isActive() || !canSync())
		{
			return;
		}
		if (snapshotNeeded && !captureIdentity())
		{
			// RSN and account hash become available a tick after LOGGED_IN (ADR-001).
			return;
		}
		if (snapshotNeeded)
		{
			snapshotNeeded = false;
			scheduler.markDirty(SyncScheduler.Category.SNAPSHOT, System.currentTimeMillis());
		}

		long now = System.currentTimeMillis();
		checkQuests(now);
		Optional<SyncScheduler.Category> next = scheduler.next(now);
		next.ifPresent(this::send);
	}

	/**
	 * Reads every quest state on the client thread (Quest#getState runs a client script) and
	 * queues an upload when anything changed. Starts once the login snapshot has gone out.
	 */
	private void checkQuests(long now)
	{
		if (!config.shareQuests() || !scheduler.hasStarted() || --ticksUntilQuestCheck > 0)
		{
			return;
		}
		ticksUntilQuestCheck = QUEST_CHECK_TICKS;
		Map<String, String> states = new LinkedHashMap<>();
		for (Quest quest : Quest.values())
		{
			states.put(quest.getName(), quest.getState(client).name());
		}
		JsonArray quests = SyncPayloads.quests(states);
		if (!quests.equals(latestQuests))
		{
			latestQuests = quests;
			scheduler.markDirty(SyncScheduler.Category.QUESTS, now);
		}
	}

	// ----- Sending -------------------------------------------------------------------------

	private void requestSnapshot()
	{
		snapshotNeeded = true;
	}

	private boolean captureIdentity()
	{
		Player player = client.getLocalPlayer();
		String name = player == null ? null : player.getName();
		long hash = client.getAccountHash();
		if (name == null || hash == LOGGED_OUT_ACCOUNT_HASH)
		{
			return false;
		}
		sessionRsn = name;
		sessionAccountHash = hash;
		return true;
	}

	private void send(SyncScheduler.Category category)
	{
		JsonObject payload;
		String kind;
		switch (category)
		{
			case SNAPSHOT:
				kind = "snapshot";
				payload = SyncPayloads.snapshot(
					sessionRsn,
					config.shareInventory() ? containerSlots(InventoryID.INV) : new JsonArray(),
					config.shareEquipment() ? containerSlots(InventoryID.WORN) : new JsonArray(),
					config.shareSkills() ? currentSkills() : new JsonObject());
				break;
			case INVENTORY:
				kind = "inventory";
				payload = SyncPayloads.slotsPayload(containerSlots(InventoryID.INV));
				break;
			case EQUIPMENT:
				kind = "equipment";
				payload = SyncPayloads.slotsPayload(containerSlots(InventoryID.WORN));
				break;
			case SKILLS:
				kind = "skills";
				payload = SyncPayloads.skillsPayload(currentSkills());
				break;
			case BANK:
				kind = "bank";
				payload = SyncPayloads.slotsPayload(latestBank == null ? new JsonArray() : latestBank);
				break;
			case QUESTS:
				kind = "quests";
				payload = SyncPayloads.questsPayload(latestQuests == null ? new JsonArray() : latestQuests);
				break;
			default:
				kind = "heartbeat";
				payload = new JsonObject();
				break;
		}

		long now = System.currentTimeMillis();
		JsonObject envelope = SyncPayloads.envelope(kind, payload, config.installationId(), sessionAccountHash,
			sequences.next(now), Instant.ofEpochMilli(now), UUID.randomUUID());
		log.debug("RuneDex sync sending {}", kind);

		post("/v1/telemetry", envelope, config.deviceToken(), response -> scheduler.onSuccess(),
			(status, code) -> handleTelemetryFailure(category, status, code));
	}

	private void sendLogout()
	{
		if (!canSync() || sessionAccountHash == LOGGED_OUT_ACCOUNT_HASH || !scheduler.hasStarted())
		{
			return;
		}
		long now = System.currentTimeMillis();
		JsonObject envelope = SyncPayloads.envelope("logout", new JsonObject(), config.installationId(),
			sessionAccountHash, sequences.next(now), Instant.ofEpochMilli(now), UUID.randomUUID());
		// Best effort: a missed logout is caught by the stale timeout on the server side.
		post("/v1/telemetry", envelope, config.deviceToken(), response -> {
		}, (status, code) -> {
		});
	}

	private void handleTelemetryFailure(SyncScheduler.Category category, int status, String code)
	{
		long now = System.currentTimeMillis();
		switch (code)
		{
			case "UNAUTHENTICATED":
			case "DEVICE_REVOKED":
				scheduler.onPermanentFailure();
				scheduler.reset();
				configManager.unsetConfiguration(RuneDexSyncConfig.GROUP, RuneDexSyncConfig.DEVICE_TOKEN);
				chat("This RuneLite client was disconnected from RuneDex. Pair again from the app to resume.");
				return;
			case "ACCOUNT_MISMATCH":
				pauseForSession("A different game account is logged in. Pair it as its own character in the app.");
				return;
			case "ACCOUNT_ALREADY_LINKED":
				pauseForSession("This game account is already linked elsewhere in RuneDex. Unlink it there first.");
				return;
			case "SNAPSHOT_REQUIRED":
				scheduler.onPermanentFailure();
				requestSnapshot();
				return;
			case "CONSENT_REQUIRED":
				if (category == SyncScheduler.Category.QUESTS && !questConsentNoticeShown)
				{
					// Pairings made before quest sync did not include quest consent.
					questConsentNoticeShown = true;
					chat("To share quests, pair again from the app: this pairing did not include quests.");
				}
				log.debug("RuneDex sync dropped {} ({})", category, code);
				scheduler.onPermanentFailure();
				return;
			case "INVALID_ARGUMENT":
			case "PAYLOAD_TOO_LARGE":
				log.debug("RuneDex sync dropped {} ({})", category, code);
				scheduler.onPermanentFailure();
				return;
			default:
				// Network errors, rate limits and server errors: retry the latest state later.
				log.debug("RuneDex sync will retry {} (status {})", category, status);
				scheduler.onRetryableFailure(category, now);
		}
	}

	private void pauseForSession(String message)
	{
		pausedForSession = true;
		scheduler.reset();
		chat(message);
	}

	// ----- Reading game state (client thread) ----------------------------------------------

	private JsonArray containerSlots(int containerId)
	{
		return slotsOf(client.getItemContainer(containerId));
	}

	/** Client thread only: item names are read from the game cache via ItemManager. */
	private JsonArray slotsOf(ItemContainer container)
	{
		if (container == null)
		{
			return new JsonArray();
		}
		Item[] items = container.getItems();
		int[] ids = new int[items.length];
		int[] quantities = new int[items.length];
		String[] names = new String[items.length];
		for (int i = 0; i < items.length; i++)
		{
			ids[i] = items[i].getId();
			quantities[i] = items[i].getQuantity();
			if (ids[i] != SyncPayloads.EMPTY_ITEM_ID && quantities[i] > 0)
			{
				names[i] = itemManager.getItemComposition(ids[i]).getName();
			}
		}
		return SyncPayloads.slots(ids, quantities, names);
	}

	private JsonObject currentSkills()
	{
		Map<String, int[]> skills = new LinkedHashMap<>();
		for (Skill skill : Skill.values())
		{
			// Skill.OVERALL is deprecated (not a real skill) but still in values(); compare by name to
			// avoid referencing the deprecated constant.
			if ("OVERALL".equals(skill.name()))
			{
				continue;
			}
			skills.put(skill.name().toLowerCase(Locale.ROOT),
				new int[]{client.getRealSkillLevel(skill), client.getSkillExperience(skill)});
		}
		return SyncPayloads.skills(skills);
	}

	// ----- HTTP ----------------------------------------------------------------------------

	private interface FailureHandler
	{
		void onFailure(int status, String code);
	}

	/**
	 * POSTs JSON on OkHttp's pool; both callbacks run on the client thread. Network failures are
	 * reported with status 0 and code "NETWORK".
	 */
	private void post(String path, JsonObject body, String token, Consumer<JsonObject> onSuccess, FailureHandler onFailure)
	{
		Request.Builder builder = new Request.Builder()
			.url(config.apiBaseUrl() + path)
			.post(RequestBody.create(JSON, gson.toJson(body)));
		if (token != null)
		{
			builder.header("Authorization", "Bearer " + token);
		}

		Call call = httpClient.newCall(builder.build());
		if (token != null)
		{
			pendingCall = call;
		}
		call.enqueue(new Callback()
		{
			@Override
			public void onFailure(Call failedCall, IOException e)
			{
				if (failedCall.isCanceled())
				{
					return;
				}
				clientThread.invoke(() -> onFailure.onFailure(0, "NETWORK"));
			}

			@Override
			public void onResponse(Call call, Response response)
			{
				try (ResponseBody responseBody = response.body())
				{
					String text = responseBody == null ? "" : responseBody.string();
					JsonObject json = parseObject(text);
					int status = response.code();
					if (response.isSuccessful())
					{
						clientThread.invoke(() -> onSuccess.accept(json));
						return;
					}
					String code = json.has("error") && json.getAsJsonObject("error").has("code")
						? json.getAsJsonObject("error").get("code").getAsString()
						: "HTTP_" + status;
					clientThread.invoke(() -> onFailure.onFailure(status, code));
				}
				catch (IOException e)
				{
					clientThread.invoke(() -> onFailure.onFailure(0, "NETWORK"));
				}
			}
		});
	}

	private JsonObject parseObject(String text)
	{
		try
		{
			JsonObject parsed = gson.fromJson(text, JsonObject.class);
			return parsed == null ? new JsonObject() : parsed;
		}
		catch (RuntimeException e)
		{
			return new JsonObject();
		}
	}

	// ----- Helpers -------------------------------------------------------------------------

	private boolean isPaired()
	{
		return !config.deviceToken().isEmpty();
	}

	private boolean canSync()
	{
		return config.syncEnabled() && isPaired() && !pausedForSession;
	}

	private void clearSession()
	{
		pendingMessages.clear();
		sessionAccountHash = LOGGED_OUT_ACCOUNT_HASH;
		sessionRsn = null;
		snapshotNeeded = false;
		latestBank = null;
		latestQuests = null;
		ticksUntilQuestCheck = 0;
	}

	/**
	 * Shows a message in the game chat. Messages raised on the login screen (for example, right
	 * after pairing) would not be visible, so they are held until the player is in game.
	 */
	private void chat(String message)
	{
		clientThread.invoke(() -> {
			if (client.getGameState() == GameState.LOGGED_IN)
			{
				client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", "RuneDex: " + message, null);
			}
			else if (pendingMessages.size() < MAX_PENDING_MESSAGES)
			{
				pendingMessages.add(message);
			}
		});
	}

	private void flushPendingMessages()
	{
		for (String message : pendingMessages)
		{
			client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", "RuneDex: " + message, null);
		}
		pendingMessages.clear();
	}
}
