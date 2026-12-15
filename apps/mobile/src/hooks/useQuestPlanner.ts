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
import {
  finishedTitles,
  levelsFromState,
  observedStates,
  type ObservedStates,
} from '@/utils/questView';
import { useObservedQuests } from './useObservedQuests';
import { useQuestMarks } from './useQuestMarks';
import { useQuestReference } from './useQuestReference';
import { useSelectedCharacter } from './useSelectedCharacter';

export interface QuestSync {
  /** Quest states RuneLite reported, by wiki title. */
  states: ObservedStates;
  observedAt: string;
}

export interface QuestCharacterProgress {
  character: Character;
  /** Quests the player marked, as stored. */
  marked: ReadonlySet<string>;
  /** Null until the plugin has synced quests for this character. */
  sync: QuestSync | null;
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
      /** Quest marks or synced states failed to load; statuses are hidden rather than wrong. */
      progressError: boolean;
    };

/**
 * Quest reference data checked against the selected character: levels, quest states synced
 * from RuneLite, and quests the player marked as done (for anything RuneLite did not report).
 */
export function useQuestPlanner(): QuestPlannerResult {
  const reference = useQuestReference();
  const selected = useSelectedCharacter();
  const characterId = selected.status === 'ready' ? selected.character.id : null;
  const marks = useQuestMarks(characterId);
  const observed = useObservedQuests(characterId);

  const quests = reference.status === 'ready' ? reference.quests : null;
  const markedList = marks.status === 'ready' ? marks.completed : null;
  const observedProgress = observed.status === 'ready' ? observed.progress : undefined;
  const state = selected.status === 'ready' ? selected.state : null;
  const character = selected.status === 'ready' ? selected.character : null;

  const characterProgress = useMemo<QuestCharacterProgress | null>(() => {
    if (!quests || !character || !markedList || observedProgress === undefined) return null;
    const marked = new Set(markedList);
    const states = observedStates(observedProgress);
    const progress: QuestProgress = {
      levels: levelsFromState(state),
      completed: effectiveCompleted(quests, finishedTitles(marked, states)),
    };
    return {
      character,
      marked,
      sync: states && observedProgress ? { states, observedAt: observedProgress.observedAt } : null,
      progress,
      evaluations: evaluateQuests(quests, progress),
      questPoints: questPointsEarned(quests, progress.completed),
    };
  }, [quests, character, markedList, observedProgress, state]);

  const total = useMemo(() => (quests ? totalQuestPoints(quests) : 0), [quests]);

  if (reference.status !== 'ready') return reference;
  if (
    selected.status === 'loading' ||
    (characterId && (marks.status === 'loading' || observed.status === 'loading'))
  ) {
    return { status: 'loading' };
  }
  return {
    status: 'ready',
    quests: reference.quests,
    totalQuestPoints: total,
    fetchedAt: reference.fetchedAt,
    fromCache:
      reference.fromCache ||
      (marks.status === 'ready' && marks.fromCache) ||
      (observed.status === 'ready' && observed.fromCache),
    characterProgress,
    progressError: marks.status === 'error' || observed.status === 'error',
  };
}
