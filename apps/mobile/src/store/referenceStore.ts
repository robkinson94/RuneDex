import type { ReferenceItem, ReferenceManifest } from '@runedex/contracts';
import { create } from 'zustand';
import { buildSearchIndex, type SearchableItem } from '@/utils/searchItems';

export type ReferenceStatus = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';

interface ReferenceState {
  status: ReferenceStatus;
  manifest: ReferenceManifest | null;
  fromCache: boolean;
  /** Version currently loaded (or loading), so concurrent hooks never double-load. */
  loadedVersion: string | null;
  itemsById: ReadonlyMap<number, ReferenceItem>;
  searchIndex: readonly SearchableItem[];
  setManifest: (manifest: ReferenceManifest | null, fromCache: boolean) => void;
  startLoading: (version: string) => void;
  setItems: (version: string, items: ReferenceItem[]) => void;
  setError: () => void;
}

export const useReferenceStore = create<ReferenceState>((set, get) => ({
  status: 'idle',
  manifest: null,
  fromCache: false,
  loadedVersion: null,
  itemsById: new Map(),
  searchIndex: [],
  setManifest: (manifest, fromCache) =>
    set(manifest ? { manifest, fromCache } : { manifest: null, fromCache, status: 'unavailable' }),
  startLoading: (version) => set({ loadedVersion: version, status: 'loading' }),
  setItems: (version, items) => {
    // Ignore results for a version that has since been superseded.
    if (get().loadedVersion !== version) return;
    set({
      status: 'ready',
      itemsById: new Map(items.map((item) => [item.id, item])),
      searchIndex: buildSearchIndex(items),
    });
  },
  setError: () => set({ status: 'error', loadedVersion: null }),
}));
