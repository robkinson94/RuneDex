package dev.robkinson94.runedex.sync;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.Test;

public class SyncPayloadsTest
{
	@Test
	public void slotsListOnlyOccupiedSlots()
	{
		JsonArray slots = SyncPayloads.slots(new int[]{995, -1, 1333}, new int[]{1000, 0, 1},
			new String[]{"Coins", null, "Rune scimitar"});
		assertEquals(2, slots.size());
		assertEquals("{\"slot\":0,\"itemId\":995,\"quantity\":1000,\"name\":\"Coins\"}", slots.get(0).toString());
		assertEquals(2, slots.get(1).getAsJsonObject().get("slot").getAsInt());
	}

	@Test
	public void invalidNamesAreOmittedAndLongNamesBounded()
	{
		JsonArray slots = SyncPayloads.slots(new int[]{1, 2, 3, 4}, new int[]{1, 1, 1, 1},
			new String[]{"null", "  ", null, repeat('x', 150)});
		assertFalse(slots.get(0).getAsJsonObject().has("name"));
		assertFalse(slots.get(1).getAsJsonObject().has("name"));
		assertFalse(slots.get(2).getAsJsonObject().has("name"));
		assertEquals(SyncPayloads.ITEM_NAME_MAX_LENGTH, slots.get(3).getAsJsonObject().get("name").getAsString().length());
	}

	private static String repeat(char c, int count)
	{
		StringBuilder builder = new StringBuilder();
		for (int i = 0; i < count; i++)
		{
			builder.append(c);
		}
		return builder.toString();
	}

	@Test
	public void envelopeCarriesTheAccountHashAsADecimalString()
	{
		long hash = 9_007_199_254_740_993L; // 2^53 + 1: not representable as a JavaScript number
		JsonObject envelope = SyncPayloads.envelope("heartbeat", new JsonObject(), "install-1", hash, 42L,
			Instant.parse("2026-12-14T00:00:00Z"), UUID.fromString("6f1c2b8e-3a4d-4c5e-9f60-718293a4b5c6"));

		assertTrue(envelope.get("accountHash").getAsJsonPrimitive().isString());
		assertEquals("9007199254740993", envelope.get("accountHash").getAsString());
		assertEquals(1, envelope.get("schemaVersion").getAsInt());
		assertEquals(42L, envelope.get("sequence").getAsLong());
		assertEquals("2026-12-14T00:00:00Z", envelope.get("observedAt").getAsString());
		assertEquals("heartbeat", envelope.get("kind").getAsString());
	}

	@Test
	public void negativeAccountHashesStayExact()
	{
		JsonObject envelope = SyncPayloads.envelope("logout", new JsonObject(), "install-1", Long.MIN_VALUE, 1L,
			Instant.EPOCH, UUID.randomUUID());
		assertEquals("-9223372036854775808", envelope.get("accountHash").getAsString());
	}

	@Test
	public void snapshotHasTheContractShape()
	{
		Map<String, int[]> skills = new LinkedHashMap<>();
		skills.put("attack", new int[]{60, 273_742});
		JsonObject payload = SyncPayloads.snapshot("Synth Hero", new JsonArray(), new JsonArray(),
			SyncPayloads.skills(skills));
		assertEquals("Synth Hero", payload.get("rsn").getAsString());
		assertEquals(60, payload.getAsJsonObject("skills").getAsJsonObject("attack").get("level").getAsInt());
		assertEquals(273_742, payload.getAsJsonObject("skills").getAsJsonObject("attack").get("xp").getAsInt());
	}

	@Test
	public void pairRequestStatesConsentExplicitly()
	{
		JsonObject body = SyncPayloads.pairRequest("AB2CD3EF", "install-1", "0.1.0", true, true, false, false,
			true);
		JsonObject consent = body.getAsJsonObject("consent");
		assertTrue(consent.get("inventory").getAsBoolean());
		assertFalse(consent.get("skills").getAsBoolean());
		assertFalse(consent.get("bank").getAsBoolean());
		assertTrue(consent.get("quests").getAsBoolean());
	}

	@Test
	public void questStatesUseTheWireNames()
	{
		Map<String, String> states = new LinkedHashMap<>();
		states.put("Synthetic Quest", "FINISHED");
		states.put(" Synthetic Sequel ", "IN_PROGRESS");
		states.put("Synthetic Saga", "NOT_STARTED");
		JsonArray quests = SyncPayloads.quests(states);
		assertEquals(3, quests.size());
		assertEquals("Synthetic Quest", quests.get(0).getAsJsonObject().get("name").getAsString());
		assertEquals("finished", quests.get(0).getAsJsonObject().get("state").getAsString());
		assertEquals("Synthetic Sequel", quests.get(1).getAsJsonObject().get("name").getAsString());
		assertEquals("inProgress", quests.get(1).getAsJsonObject().get("state").getAsString());
		assertEquals("notStarted", quests.get(2).getAsJsonObject().get("state").getAsString());
	}

	@Test
	public void questStatesSkipUnknownStatesBlankNamesAndRepeats()
	{
		Map<String, String> states = new LinkedHashMap<>();
		states.put("Synthetic Quest", "FINISHED");
		states.put("Synthetic Quest ", "NOT_STARTED");
		states.put("Synthetic Future", "SOME_NEW_STATE");
		states.put("  ", "FINISHED");
		JsonArray quests = SyncPayloads.quests(states);
		assertEquals(1, quests.size());
		assertEquals("finished", quests.get(0).getAsJsonObject().get("state").getAsString());
		assertEquals(quests, SyncPayloads.questsPayload(quests).getAsJsonArray("quests"));
	}

	@Test
	public void sequenceIsStrictlyIncreasing()
	{
		SequenceGenerator sequences = new SequenceGenerator();
		long first = sequences.next(1_000);
		long second = sequences.next(1_000);
		long third = sequences.next(500); // clock went backwards
		assertTrue(second > first);
		assertTrue(third > second);
		assertEquals(5_000, sequences.next(5_000));
	}
}
