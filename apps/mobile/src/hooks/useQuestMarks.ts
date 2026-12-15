import { useEffect, useState } from 'react';
import { subscribeToQuestMarks } from '@/services/questProgressService';
import { useAuthStore } from '@/store/authStore';

export type QuestMarksResult =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; completed: string[]; fromCache: boolean };

interface KeyedMarks {
  key: string;
  result: QuestMarksResult;
}

/** Live quest marks for one character (quests the player marked as done). */
export function useQuestMarks(characterId: string | null): QuestMarksResult {
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const key = uid && characterId ? `${uid}/${characterId}` : null;
  const [keyed, setKeyed] = useState<KeyedMarks | null>(null);

  useEffect(() => {
    if (!uid || !characterId || !key) return undefined;
    return subscribeToQuestMarks(
      uid,
      characterId,
      ({ data, fromCache }) =>
        setKeyed({ key, result: { status: 'ready', completed: data.completed, fromCache } }),
      () => setKeyed({ key, result: { status: 'error' } }),
    );
  }, [uid, characterId, key]);

  if (!keyed || keyed.key !== key) return { status: 'loading' };
  return keyed.result;
}
