import type { Goal } from '@runedex/contracts';
import { useEffect, useState } from 'react';
import { subscribeToGoals } from '@/services/goalService';
import { useAuthStore } from '@/store/authStore';

export type GoalsResult =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; goals: Goal[] };

interface KeyedGoals {
  key: string;
  goals: Goal[] | null;
}

/** Live goals for one character. */
export function useGoals(characterId: string | null): GoalsResult {
  const uid = useAuthStore((store) => store.user?.uid ?? null);
  const key = uid && characterId ? `${uid}/${characterId}` : null;
  const [result, setResult] = useState<KeyedGoals | null>(null);

  useEffect(() => {
    if (!uid || !characterId || !key) return undefined;
    return subscribeToGoals(
      uid,
      characterId,
      (goals) => setResult({ key, goals }),
      () => setResult({ key, goals: null }),
    );
  }, [uid, characterId, key]);

  if (!result || result.key !== key) return { status: 'loading' };
  if (result.goals === null) return { status: 'error' };
  return { status: 'ready', goals: result.goals };
}
