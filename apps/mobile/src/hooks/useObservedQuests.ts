import type { ObservedQuestProgress } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import { subscribeToObservedQuests } from '@/services/questProgressService';
import { useAuthStore } from '@/store/authStore';

export type ObservedQuestsResult =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; progress: ObservedQuestProgress | null; fromCache: boolean };

interface KeyedObserved {
  key: string;
  result: ObservedQuestsResult;
}

/** Live quest states synced from RuneLite for one character. */
export function useObservedQuests(characterId: string | null): ObservedQuestsResult {
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const key = uid && characterId ? `${uid}/${characterId}` : null;
  const [keyed, setKeyed] = useState<KeyedObserved | null>(null);

  useEffect(() => {
    if (!uid || !characterId || !key) return undefined;
    return subscribeToObservedQuests(
      uid,
      characterId,
      ({ data, fromCache }) =>
        setKeyed({ key, result: { status: 'ready', progress: data, fromCache } }),
      () => setKeyed({ key, result: { status: 'error' } }),
    );
  }, [uid, characterId, key]);

  if (!keyed || keyed.key !== key) return { status: 'loading' };
  return keyed.result;
}
