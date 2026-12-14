import type { CharacterState, Goal } from '@runedex/contracts';
import { describeGoal, type GoalView } from './goalView';

/** The unfinished goal closest to completion, for the Home screen (SPEC §11: next goal). */
export function nextGoal(goals: Goal[], state: CharacterState | null, now: Date): GoalView | null {
  const open = goals
    .map((goal) => describeGoal(goal, state, now))
    .filter((view) => view.progress !== null && !view.progress.complete);
  open.sort((a, b) => (b.progress?.fraction ?? 0) - (a.progress?.fraction ?? 0));
  return open[0] ?? null;
}
