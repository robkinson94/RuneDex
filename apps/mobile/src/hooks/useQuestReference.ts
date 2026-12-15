import type { ReferenceQuest } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import { loadQuests, subscribeToQuestsManifest } from '@/services/referenceService';

export type QuestReferenceResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** No quest data has been published yet. */
  | { status: 'unavailable' }
  | { status: 'ready'; quests: ReferenceQuest[]; fetchedAt: string; fromCache: boolean };

/** Every released quest from the current reference data version. */
export function useQuestReference(): QuestReferenceResult {
  const [result, setResult] = useState<QuestReferenceResult>({ status: 'loading' });

  useEffect(() => {
    let loadedVersion: string | null = null;
    let loaded: { quests: ReferenceQuest[]; fetchedAt: string } | null = null;
    let latestFromCache = true;
    let active = true;
    const set = (next: QuestReferenceResult) => {
      if (active) setResult(next);
    };
    const unsubscribe = subscribeToQuestsManifest(
      ({ data, fromCache }) => {
        latestFromCache = fromCache;
        if (!data) {
          set({ status: 'unavailable' });
          return;
        }
        if (loadedVersion === data.currentVersion) {
          // Same data; only the cache state changed (for example, the server confirmed it).
          if (loaded) set({ status: 'ready', ...loaded, fromCache: latestFromCache });
          return;
        }
        loadedVersion = data.currentVersion;
        loaded = null;
        loadQuests(data.currentVersion)
          .then((quests) => {
            loaded = { quests, fetchedAt: data.fetchedAt };
            // The server may have confirmed the manifest while this was loading.
            set({ status: 'ready', ...loaded, fromCache: latestFromCache });
          })
          .catch(() => set({ status: 'error' }));
      },
      () => set({ status: 'error' }),
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return result;
}
