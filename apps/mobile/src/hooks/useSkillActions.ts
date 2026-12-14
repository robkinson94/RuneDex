import type { SkillAction, SkillKey } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import { loadSkillActions, subscribeToSkillActionsManifest } from '@/services/referenceService';

export type SkillActionsResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** The wiki has no calculator data for this skill (combat skills and Slayer). */
  | { status: 'unsupported' }
  | { status: 'ready'; actions: SkillAction[]; fetchedAt: string; fromCache: boolean };

interface KeyedResult {
  skill: SkillKey;
  result: SkillActionsResult;
}

/** Catalogued ways to earn XP in one skill, from the current reference data version. */
export function useSkillActions(skill: SkillKey): SkillActionsResult {
  const [keyed, setKeyed] = useState<KeyedResult | null>(null);

  useEffect(() => {
    let loadedVersion: string | null = null;
    let loaded: { actions: SkillAction[]; fetchedAt: string } | null = null;
    let latestFromCache = true;
    let active = true;
    const set = (result: SkillActionsResult) => {
      if (active) setKeyed({ skill, result });
    };
    const unsubscribe = subscribeToSkillActionsManifest(
      ({ data, fromCache }) => {
        latestFromCache = fromCache;
        if (!data) {
          set({ status: 'error' });
          return;
        }
        if (!data.skills.includes(skill)) {
          set({ status: 'unsupported' });
          return;
        }
        if (loadedVersion === data.currentVersion) {
          // Same data; only the cache state changed (for example, the server confirmed it).
          if (loaded) set({ status: 'ready', ...loaded, fromCache: latestFromCache });
          return;
        }
        loadedVersion = data.currentVersion;
        loaded = null;
        loadSkillActions(data.currentVersion, skill)
          .then((actions) => {
            loaded = { actions, fetchedAt: data.fetchedAt };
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
  }, [skill]);

  if (!keyed || keyed.skill !== skill) return { status: 'loading' };
  return keyed.result;
}
