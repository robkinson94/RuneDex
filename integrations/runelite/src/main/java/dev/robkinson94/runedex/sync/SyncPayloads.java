package dev.robkinson94.runedex.sync;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Builds JSON bodies matching packages/contracts (telemetry.ts, pairing.ts). Pure: no RuneLite
 * types, so the exact wire format is unit tested. Never logs anything.
 */
final class SyncPayloads
{
	static final int TELEMETRY_SCHEMA_VERSION = 1;
	static final int EMPTY_ITEM_ID = -1;

	private SyncPayloads()
	{
	}

	/** Matches ITEM_NAME_MAX_LENGTH in packages/contracts. */
	static final int ITEM_NAME_MAX_LENGTH = 100;

	/**
	 * Occupied slots only, as {slot, itemId, quantity, name?}. {@code names} holds the game
	 * client's item names (so untradeable items are named); a null or invalid name is omitted.
	 */
	static JsonArray slots(int[] itemIds, int[] quantities, String[] names)
	{
		JsonArray slots = new JsonArray();
		for (int i = 0; i < itemIds.length && i < quantities.length; i++)
		{
			if (itemIds[i] == EMPTY_ITEM_ID || quantities[i] <= 0)
			{
				continue;
			}
			JsonObject slot = new JsonObject();
			slot.addProperty("slot", i);
			slot.addProperty("itemId", itemIds[i]);
			slot.addProperty("quantity", quantities[i]);
			String name = i < names.length ? cleanName(names[i]) : null;
			if (name != null)
			{
				slot.addProperty("name", name);
			}
			slots.add(slot);
		}
		return slots;
	}

	/** Trims and bounds a cache name; the cache uses the literal "null" for unnamed entries. */
	static String cleanName(String name)
	{
		if (name == null)
		{
			return null;
		}
		String trimmed = name.trim();
		if (trimmed.isEmpty() || "null".equalsIgnoreCase(trimmed))
		{
			return null;
		}
		return trimmed.length() > ITEM_NAME_MAX_LENGTH ? trimmed.substring(0, ITEM_NAME_MAX_LENGTH) : trimmed;
	}

	/** Skill key (e.g. "attack") to {level, xp}. */
	static JsonObject skills(Map<String, int[]> levelAndXpBySkill)
	{
		JsonObject skills = new JsonObject();
		for (Map.Entry<String, int[]> entry : levelAndXpBySkill.entrySet())
		{
			JsonObject skill = new JsonObject();
			skill.addProperty("level", entry.getValue()[0]);
			skill.addProperty("xp", entry.getValue()[1]);
			skills.add(entry.getKey(), skill);
		}
		return skills;
	}

	/** Matches the quest name limit in packages/contracts telemetry.ts. */
	static final int QUEST_NAME_MAX_LENGTH = 100;

	/**
	 * Wire name for a RuneLite {@code QuestState} constant name, or null for an unknown state
	 * (a newer RuneLite could add one; it is then left out rather than guessed).
	 */
	static String questState(String runeLiteStateName)
	{
		switch (runeLiteStateName)
		{
			case "NOT_STARTED":
				return "notStarted";
			case "IN_PROGRESS":
				return "inProgress";
			case "FINISHED":
				return "finished";
			default:
				return null;
		}
	}

	/**
	 * Quest name (RuneLite display name) to RuneLite state name, as [{name, state}]. Blank or
	 * overlong names and unknown states are skipped; the first of any repeated name wins.
	 */
	static JsonArray quests(Map<String, String> stateByName)
	{
		Map<String, String> unique = new LinkedHashMap<>();
		for (Map.Entry<String, String> entry : stateByName.entrySet())
		{
			String name = entry.getKey() == null ? "" : entry.getKey().trim();
			String state = entry.getValue() == null ? null : questState(entry.getValue());
			if (name.isEmpty() || name.length() > QUEST_NAME_MAX_LENGTH || state == null)
			{
				continue;
			}
			unique.putIfAbsent(name, state);
		}
		JsonArray quests = new JsonArray();
		for (Map.Entry<String, String> entry : unique.entrySet())
		{
			JsonObject quest = new JsonObject();
			quest.addProperty("name", entry.getKey());
			quest.addProperty("state", entry.getValue());
			quests.add(quest);
		}
		return quests;
	}

	static JsonObject questsPayload(JsonArray quests)
	{
		JsonObject payload = new JsonObject();
		payload.add("quests", quests);
		return payload;
	}

	static JsonObject snapshot(String rsn, JsonArray inventory, JsonArray equipment, JsonObject skills)
	{
		JsonObject payload = new JsonObject();
		payload.addProperty("rsn", rsn);
		payload.add("inventory", inventory);
		payload.add("equipment", equipment);
		payload.add("skills", skills);
		return payload;
	}

	static JsonObject slotsPayload(JsonArray slots)
	{
		JsonObject payload = new JsonObject();
		payload.add("slots", slots);
		return payload;
	}

	static JsonObject skillsPayload(JsonObject skills)
	{
		JsonObject payload = new JsonObject();
		payload.add("skills", skills);
		return payload;
	}

	/**
	 * Telemetry envelope. The account hash is sent as a decimal string because it is a Java long
	 * that exceeds JavaScript's safe integer range (SPEC §7).
	 */
	static JsonObject envelope(String kind, JsonObject payload, String installationId, long accountHash,
		long sequence, Instant observedAt, UUID eventId)
	{
		JsonObject envelope = new JsonObject();
		envelope.addProperty("schemaVersion", TELEMETRY_SCHEMA_VERSION);
		envelope.addProperty("eventId", eventId.toString());
		envelope.addProperty("installationId", installationId);
		envelope.addProperty("accountHash", Long.toString(accountHash));
		envelope.addProperty("sequence", sequence);
		envelope.addProperty("observedAt", observedAt.toString());
		envelope.addProperty("kind", kind);
		envelope.add("payload", payload);
		return envelope;
	}

	static JsonObject pairRequest(String code, String installationId, String pluginVersion, boolean inventory,
		boolean equipment, boolean skills, boolean bank, boolean quests)
	{
		JsonObject consent = new JsonObject();
		consent.addProperty("inventory", inventory);
		consent.addProperty("equipment", equipment);
		consent.addProperty("skills", skills);
		consent.addProperty("bank", bank);
		consent.addProperty("quests", quests);
		JsonObject body = new JsonObject();
		body.addProperty("code", code);
		body.addProperty("installationId", installationId);
		body.addProperty("pluginVersion", pluginVersion);
		body.add("consent", consent);
		return body;
	}
}
