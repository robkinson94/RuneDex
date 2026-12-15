import type { Character, ReferenceQuest } from '@runedex/contracts';
import {
  effectiveCompleted,
  evaluateQuests,
  questPointsEarned,
  totalQuestPoints,
  type QuestEvaluation,
  type QuestProgress,
} from '@runedex/domain';
import { useMemo } from 'react';
import { levelsFromState } from '@/utils/questView';
import { useQuestMarks } from './useQuestMarks';
import { useQuestReference } from './useQuestReference';
import { useSelectedCharacter } from './useSelectedCharacter';

export interface QuestCharacterProgress {
  character: Character;
  /** Quests the player marked, as stored. */
  marked: ReadonlySet<string>;
  progress: QuestProgress;
  evaluations: ReadonlyMap<string, QuestEvaluation>;
  questPoints: number;
}

export type QuestPlannerResult =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'unavailable' }
  | {
      status: 'ready';
      quests: ReferenceQuest[];
      totalQuestPoints: number;
      fetchedAt: string;
      fromCache: boolean;
      /** Null when no character is selected: the list still works, without statuses. */
      characterProgress: QuestCharacterProgress | null;
      /** Quest marks failed to load; statuses are not shown rather than shown wrong. */
      marksError: boolean;
    };

/** Quest reference data checked against the selected character's levels and quest marks. */
export function useQuestPlanner(): QuestPlannerResult {
  const reference = useQuestReference();
  const selected = useSelectedCharacter();
  const characterId = selected.status === 'ready' ? selected.character.id : null;
  const marks = useQuestMarks(characterId);

  const quests = reference.status === 'ready' ? reference.quests : null;
  const markedList = marks.status === 'ready' ? marks.completed : null;
  const state = selected.status === 'ready' ? selected.state : null;
  const character = selected.status === 'ready' ? selected.character : null;

  const characterProgress = useMemo<QuestCharacterProgress | null>(() => {
    if (!quests || !character || !markedList) return null;
    const marked = new Set(markedList);
    const progress: QuestProgress = {
      levels: levelsFromState(state),
      completed: effectiveCompleted(quests, marked),
    };
    return {
      character,
      marked,
      progress,
      evaluations: evaluateQuests(quests, progress),
      questPoints: questPointsEarned(quests, progress.completed),
    };
  }, [quests, character, markedList, state]);

  const total = useMemo(() => (quests ? totalQuestPoints(quests) : 0), [quests]);

  if (reference.status !== 'ready') return reference;
  if (selected.status === 'loading' || (characterId && marks.status === 'loading')) {
    return { status: 'loading' };
  }
  return {
    status: 'ready',
    quests: reference.quests,
    totalQuestPoints: total,
    fetchedAt: reference.fetchedAt,
    fromCache: reference.fromCache || (marks.status === 'ready' && marks.fromCache),
    characterProgress,
    marksError: marks.status === 'error',
  };
}
