import type { ReferenceItem } from '@runedex/contracts';

export type MembersFilter = 'all' | 'free' | 'members';

export interface SearchableItem {
  item: ReferenceItem;
  /** Lower-cased name with collapsed whitespace. */
  key: string;
}

export const DEFAULT_SEARCH_LIMIT = 50;

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Precompute search keys once per data version, not per keystroke. */
export function buildSearchIndex(items: readonly ReferenceItem[]): SearchableItem[] {
  return items.map((item) => ({ item, key: normalise(item.name) }));
}

function score(entry: SearchableItem, query: string, queryId: number | null): number | null {
  if (queryId !== null && entry.item.id === queryId) return 0;
  if (entry.key === query) return 0;
  if (entry.key.startsWith(query)) return 1;
  if (entry.key.includes(` ${query}`) || entry.key.includes(`(${query}`)) return 2;
  if (entry.key.includes(query)) return 3;
  return null;
}

function matchesFilter(item: ReferenceItem, filter: MembersFilter): boolean {
  if (filter === 'free') return !item.members;
  if (filter === 'members') return item.members;
  return true;
}

/**
 * Ranks exact matches, then prefixes, then word starts, then substrings; ties go to the
 * shorter name, then alphabetical. A numeric query also matches an item ID exactly.
 */
export function searchItems(
  index: readonly SearchableItem[],
  rawQuery: string,
  filter: MembersFilter,
  limit: number = DEFAULT_SEARCH_LIMIT,
): ReferenceItem[] {
  const query = normalise(rawQuery);
  if (query.length === 0) return [];
  const queryId = /^\d+$/.test(query) ? Number(query) : null;

  const matches: Array<{ entry: SearchableItem; rank: number }> = [];
  for (const entry of index) {
    if (!matchesFilter(entry.item, filter)) continue;
    const rank = score(entry, query, queryId);
    if (rank !== null) matches.push({ entry, rank });
  }

  matches.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.entry.key.length - b.entry.key.length ||
      a.entry.key.localeCompare(b.entry.key),
  );
  return matches.slice(0, limit).map(({ entry }) => entry.item);
}
