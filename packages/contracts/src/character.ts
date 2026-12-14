import { z } from 'zod';
import { hiscoresOverallSchema, hiscoresSkillSchema } from './hiscores';
import { skillKeySchema } from './skills';
import { itemSlotSchema } from './telemetry';

export const accountTypeSchema = z.enum([
  'normal',
  'ironman',
  'hardcoreIronman',
  'ultimateIronman',
  'groupIronman',
  'hardcoreGroupIronman',
]);
export type AccountType = z.infer<typeof accountTypeSchema>;

export const ownershipStatusSchema = z.enum(['publicLookup', 'paired']);
export type OwnershipStatus = z.infer<typeof ownershipStatusSchema>;

export const RSN_HISTORY_LIMIT = 10;

/** Client-side view of users/{uid}/characters/{cid}. Timestamps are converted to ISO strings. */
export const characterSchema = z.object({
  id: z.string().min(1),
  rsn: z.string().min(1),
  rsnHistory: z
    .array(z.object({ rsn: z.string().min(1), changedAt: z.iso.datetime() }))
    .max(RSN_HISTORY_LIMIT),
  accountType: accountTypeSchema,
  ownershipStatus: ownershipStatusSchema,
  lastSyncAt: z.iso.datetime().nullable(),
  /** RSN reported by RuneLite that differs from `rsn`; shown for the user to confirm (SPEC §7). */
  reportedRsn: z.string().nullable(),
});

export type Character = z.infer<typeof characterSchema>;

export const characterStateSourceSchema = z.enum(['hiscores', 'runelite']);
export type CharacterStateSource = z.infer<typeof characterStateSourceSchema>;

export const connectionStatusSchema = z.enum(['online', 'offline']);
export type ConnectionStatus = z.infer<typeof connectionStatusSchema>;

/**
 * Client-side view of users/{uid}/characters/{cid}/state/current. Hiscores characters have
 * skills only; RuneLite-synced characters also carry inventory, equipment and connection data.
 */
export const characterStateSchema = z.object({
  source: characterStateSourceSchema,
  observedAt: z.iso.datetime(),
  overall: hiscoresOverallSchema,
  skills: z.partialRecord(skillKeySchema, hiscoresSkillSchema),
  inventory: z.array(itemSlotSchema).nullable(),
  equipment: z.array(itemSlotSchema).nullable(),
  connectionStatus: connectionStatusSchema.nullable(),
  /** Server receipt time of the last message from the plugin. */
  lastHeartbeatAt: z.iso.datetime().nullable(),
  /**
   * XP at the start of the current RuneLite session (set by each login snapshot), so the app
   * can show XP gained this session. Null for Hiscores data.
   */
  session: z
    .object({
      startedAt: z.iso.datetime(),
      startXp: z.partialRecord(skillKeySchema, z.number().int().min(0).max(200_000_000)),
    })
    .nullable(),
});

export type CharacterState = z.infer<typeof characterStateSchema>;

/** Client-side view of users/{uid}/devices/{deviceId}. */
export const deviceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  characterId: z.string().min(1),
  lastSeenAt: z.iso.datetime().nullable(),
  revokedAt: z.iso.datetime().nullable(),
});

export type Device = z.infer<typeof deviceSchema>;

/** The plugin heartbeats every 60 s; after this long without contact the data is stale (SPEC §8). */
export const SYNC_STALE_AFTER_MS = 120_000;
