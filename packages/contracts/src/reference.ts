import { z } from 'zod';

/**
 * Raw item from prices.runescape.wiki /api/v2/osrs/mapping (verified 13 December 2026).
 * `lowalch`, `highalch`, `limit` and `value` are absent for some items.
 * `icon` is a wiki image file name; images are licensed per file, so RuneDex never uses them.
 */
export const rawItemMappingSchema = z.object({
  id: z.number().int().nonnegative(),
  name: z.string().min(1).max(200),
  examine: z.string().max(2_000),
  members: z.boolean(),
  value: z.number().int().nonnegative().optional(),
  highalch: z.number().int().nonnegative().optional(),
  lowalch: z.number().int().nonnegative().optional(),
  limit: z.number().int().nonnegative().optional(),
});

export type RawItemMapping = z.infer<typeof rawItemMappingSchema>;

export const REFERENCE_LICENCE = 'CC BY-NC-SA 3.0';
export const WIKI_LICENCE_URL = 'https://meta.weirdgloop.org/w/Licensing';

/** Attribution link required by the wiki licence (verified redirect to the item page). */
export function wikiItemUrl(itemId: number): string {
  return `https://oldschool.runescape.wiki/w/Special:Lookup?type=item&id=${itemId}`;
}

/** Normalised item as stored in reference chunks. Missing numbers are `null` (unknown). */
export const referenceItemSchema = z.object({
  id: z.number().int().nonnegative(),
  name: z.string().min(1),
  examine: z.string(),
  members: z.boolean(),
  value: z.number().int().nonnegative().nullable(),
  highAlch: z.number().int().nonnegative().nullable(),
  lowAlch: z.number().int().nonnegative().nullable(),
  buyLimit: z.number().int().nonnegative().nullable(),
});

export type ReferenceItem = z.infer<typeof referenceItemSchema>;

export const referenceSourceSchema = z.enum(['osrsWikiPrices']);
export type ReferenceSource = z.infer<typeof referenceSourceSchema>;

/**
 * Manifest at referenceIndexes/items (ADR-007). Clients read `currentVersion`, then load
 * `chunkCount` chunks from referenceIndexes/items/versions/{currentVersion}/chunks/{0..n-1}.
 */
export const referenceManifestSchema = z.object({
  currentVersion: z.string().min(1),
  chunkCount: z.number().int().positive(),
  itemCount: z.number().int().nonnegative(),
  source: referenceSourceSchema,
  licence: z.literal(REFERENCE_LICENCE),
  /** When the data was fetched from the provider. */
  fetchedAt: z.iso.datetime(),
});

export type ReferenceManifest = z.infer<typeof referenceManifestSchema>;

export const REFERENCE_CHUNK_SIZE = 1_000;

export const referenceItemChunkSchema = z.object({
  items: z.array(referenceItemSchema).max(REFERENCE_CHUNK_SIZE),
});

export type ReferenceItemChunk = z.infer<typeof referenceItemChunkSchema>;
