import { useEffect } from 'react';
import { loadItemChunks, subscribeToItemManifest } from '@/services/referenceService';
import { useReferenceStore } from '@/store/referenceStore';

/**
 * Keeps item reference data loaded for the current manifest version. Safe to use from several
 * screens: the store guards against loading the same version twice.
 */
export function useItemReference(): void {
  useEffect(
    () =>
      subscribeToItemManifest(
        ({ data, fromCache }) => {
          const store = useReferenceStore.getState();
          store.setManifest(data, fromCache);
          if (!data || store.loadedVersion === data.currentVersion) return;
          store.startLoading(data.currentVersion);
          loadItemChunks(data)
            .then((items) => useReferenceStore.getState().setItems(data.currentVersion, items))
            .catch(() => useReferenceStore.getState().setError());
        },
        () => useReferenceStore.getState().setError(),
      ),
    [],
  );
}
