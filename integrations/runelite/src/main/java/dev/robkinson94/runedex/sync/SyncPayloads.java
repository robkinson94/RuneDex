package dev.robkinson94.runedex.sync;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.time.Instant;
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
		boolean equipment, boolean skills, boolean bank)
	{
		JsonObject consent = new JsonObject();
		consent.addProperty("inventory", inventory);
		consent.addProperty("equipment", equipment);
		consent.addProperty("skills", skills);
		consent.addProperty("bank", bank);
		JsonObject body = new JsonObject();
		body.addProperty("code", code);
		body.addProperty("installationId", installationId);
		body.addProperty("pluginVersion", pluginVersion);
		body.add("consent", consent);
		return body;
	}
}
