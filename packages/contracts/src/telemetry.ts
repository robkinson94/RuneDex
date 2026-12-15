import { z } from 'zod';
import { accountHashSchema } from './accountHash';
import { TELEMETRY_SCHEMA_VERSION } from './protocol';
import { skillKeySchema } from './skills';

/** Container sizes (RuneLite gameval InventoryID INV/WORN/BANK, verified 13 December 2026). */
export const INVENTORY_SLOTS = 28;
export const EQUIPMENT_SLOTS = 14;
/** Generous upper bound on bank slots; validation only. */
export const MAX_BANK_SLOTS = 2_000;

/**
 * RuneLite EquipmentInventorySlot indices (verified with javap, RuneLite 1.13.10).
 * ARMS (6), HAIR (8) and JAW (11) are body-model slots that never hold items.
 */
export const EQUIPMENT_SLOT_NAMES: Readonly<Record<number, string>> = {
  0: 'Head',
  1: 'Cape',
  2: 'Neck',
  3: 'Weapon',
  4: 'Body',
  5: 'Shield',
  7: 'Legs',
  9: 'Hands',
  10: 'Feet',
  12: 'Ring',
  13: 'Ammo',
};

const MAX_QUANTITY = 2_147_483_647;

export const ITEM_NAME_MAX_LENGTH = 100;

export const itemSlotSchema = z.object({
  slot: z.number().int().nonnegative(),
  itemId: z.number().int().nonnegative(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  /**
   * Item name from the game client's cache, so untradeable items (which Dex reference data does
   * not cover) are named too. Optional: older plugins and Hiscores-only data omit it.
   */
  name: z.string().trim().min(1).max(ITEM_NAME_MAX_LENGTH).optional(),
});

export type ItemSlot = z.infer<typeof itemSlotSchema>;

function slotsSchema(maxSlots: number) {
  return z
    .array(itemSlotSchema)
    .max(maxSlots)
    .refine((slots) => slots.every((slot) => slot.slot < maxSlots), 'Slot index out of range')
    .refine(
      (slots) => new Set(slots.map((slot) => slot.slot)).size === slots.length,
      'Duplicate slot index',
    );
}

/** Occupied slots only; anything not listed is empty. */
export const inventorySlotsSchema = slotsSchema(INVENTORY_SLOTS);
export const equipmentSlotsSchema = slotsSchema(EQUIPMENT_SLOTS);
export const bankSlotsSchema = slotsSchema(MAX_BANK_SLOTS);

export const telemetrySkillSchema = z.object({
  level: z.number().int().min(1).max(99),
  xp: z.number().int().min(0).max(200_000_000),
});

export type TelemetrySkill = z.infer<typeof telemetrySkillSchema>;

export const telemetrySkillsSchema = z.partialRecord(skillKeySchema, telemetrySkillSchema);

/** Quest state as RuneLite reports it (net.runelite.api.QuestState, verified in 1.13.10). */
export const questProgressStateSchema = z.enum(['notStarted', 'inProgress', 'finished']);
export type QuestProgressState = z.infer<typeof questProgressStateSchema>;

/** RuneLite 1.13.10 lists 221 quests and miniquests; leave room for new releases. */
export const MAX_REPORTED_QUESTS = 400;

/**
 * Every quest the plugin's RuneLite version knows, by RuneLite's display name. Quests missing
 * from the list (for example, released after that RuneLite version) are unknown, not unstarted.
 */
export const telemetryQuestsSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(100),
      state: questProgressStateSchema,
    }),
  )
  .max(MAX_REPORTED_QUESTS)
  .refine(
    (quests) => new Set(quests.map((quest) => quest.name)).size === quests.length,
    'Duplicate quest name',
  );

const RSN_MAX = 12;

export const snapshotPayloadSchema = z.object({
  rsn: z.string().min(1).max(RSN_MAX),
  inventory: inventorySlotsSchema,
  equipment: equipmentSlotsSchema,
  skills: telemetrySkillsSchema,
});

const envelopeBase = {
  schemaVersion: z.literal(TELEMETRY_SCHEMA_VERSION),
  /** Client-generated UUID; used to recognise retries. */
  eventId: z.uuid(),
  installationId: z.string().min(8).max(64),
  /** Decimal string of the Java long; never a number (SPEC §7). */
  accountHash: accountHashSchema,
  /** Strictly increasing per installation; stale or repeated values are ignored. */
  sequence: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  /** Client clock; informational only, never trusted for ordering or billing. */
  observedAt: z.iso.datetime(),
};

/**
 * Telemetry envelope sent by the sync plugin to POST /v1/telemetry (SPEC §8).
 * `heartbeat` and `logout` extend the SPEC's kinds so the server can mark connection status.
 */
export const telemetryEnvelopeSchema = z.discriminatedUnion('kind', [
  z
    .object({ ...envelopeBase, kind: z.literal('snapshot'), payload: snapshotPayloadSchema })
    .strict(),
  z
    .object({
      ...envelopeBase,
      kind: z.literal('inventory'),
      payload: z.object({ slots: inventorySlotsSchema }).strict(),
    })
    .strict(),
  z
    .object({
      ...envelopeBase,
      kind: z.literal('equipment'),
      payload: z.object({ slots: equipmentSlotsSchema }).strict(),
    })
    .strict(),
  z
    .object({
      ...envelopeBase,
      kind: z.literal('skills'),
      payload: z.object({ skills: telemetrySkillsSchema }).strict(),
    })
    .strict(),
  z
    .object({
      ...envelopeBase,
      kind: z.literal('bank'),
      payload: z.object({ slots: bankSlotsSchema }).strict(),
    })
    .strict(),
  z
    .object({
      ...envelopeBase,
      kind: z.literal('quests'),
      payload: z.object({ quests: telemetryQuestsSchema }).strict(),
    })
    .strict(),
  z
    .object({ ...envelopeBase, kind: z.literal('heartbeat'), payload: z.object({}).strict() })
    .strict(),
  z.object({ ...envelopeBase, kind: z.literal('logout'), payload: z.object({}).strict() }).strict(),
]);

export type TelemetryEnvelope = z.infer<typeof telemetryEnvelopeSchema>;
export type TelemetryKind = TelemetryEnvelope['kind'];

export const telemetryResponseSchema = z.object({
  status: z.enum(['accepted', 'duplicate']),
});

export type TelemetryResponse = z.infer<typeof telemetryResponseSchema>;

/** Largest accepted telemetry body (a full bank is the largest payload). */
export const MAX_TELEMETRY_BYTES = 256 * 1024;
