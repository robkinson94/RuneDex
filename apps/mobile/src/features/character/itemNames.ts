import type { ReferenceItem } from '@runedex/contracts';

/** Item names come from Dex reference data; untradeable items may not be listed there. */
export function itemName(itemsById: ReadonlyMap<number, ReferenceItem>, itemId: number): string {
  return itemsById.get(itemId)?.name ?? `Item ${itemId}`;
}

const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-GB');

export function formatQuantity(quantity: number): string {
  return quantity >= 100_000 ? compact.format(quantity) : full.format(quantity);
}
