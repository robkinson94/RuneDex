import type { ReferenceItem } from '@runedex/contracts';

/**
 * Prefers the name the game client sent with the slot (covers untradeable items), then Dex
 * reference data (tradeable items only), then the bare item ID.
 */
export function itemName(
  itemsById: ReadonlyMap<number, ReferenceItem>,
  itemId: number,
  clientName?: string,
): string {
  return clientName ?? itemsById.get(itemId)?.name ?? `Item ${itemId}`;
}

const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-GB');

export function formatQuantity(quantity: number): string {
  return quantity >= 100_000 ? compact.format(quantity) : full.format(quantity);
}
