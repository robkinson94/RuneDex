/**
 * Quest requirements as a graph (SPEC §12 quest and unlock planner). Structurally the contracts
 * quest types; domain has no dependencies. Pure: completion and levels are passed in.
 */

export type QuestRequirementInput =
  | {
      kind: 'skill';
      skill: string;
      level: number;
      boostable: boolean | null;
      requiredToStart: boolean | null;
      note: string | null;
    }
  | { kind: 'quest'; title: string }
  | { kind: 'questPoints'; points: number }
  | { kind: 'other'; text: string };

export interface PlannerQuest {
  title: string;
  members: boolean;
  questPoints: number;
  /** Parent quest when this is one part of a quest listed in parts. */
  partOf: string | null;
  /** Null when the source has no requirements data (unknown, not "none"). */
  requirements: readonly QuestRequirementInput[] | null;
}

export interface QuestProgress {
  /** Known skill levels by skill key; missing or null means unknown. */
  levels: Readonly<Partial<Record<string, number | null>>>;
  /** Quests the player has marked as done. */
  completed: ReadonlySet<string>;
}

/**
 * `unchecked` is for requirements RuneDex cannot evaluate (free text such as "able to defeat
 * a level 83 dragon"). Unmarked quests count as not done: RuneDex only knows what it is told.
 */
export type RequirementStatus = 'met' | 'unmet' | 'unknown' | 'unchecked';

export interface EvaluatedRequirement {
  requirement: QuestRequirementInput;
  status: RequirementStatus;
  /** The player's level or quest points, when the requirement is a number. */
  current: number | null;
}

/** `unknown` when a level is unknown or the quest has no requirements data. */
export type QuestStatus = 'done' | 'ready' | 'blocked' | 'unknown';

export interface QuestEvaluation {
  status: QuestStatus;
  requirements: EvaluatedRequirement[];
  /** Requirements shown as text but not checked; "ready" never accounts for these. */
  uncheckedCount: number;
}

export interface SkillGap {
  skill: string;
  level: number;
  /** Null when the player's level is unknown. */
  current: number | null;
  boostable: boolean | null;
  /** The quest on the path that needs this level. */
  quest: string;
}

export interface QuestPath {
  /** Quests to complete before the target, every prerequisite before the quests needing it. */
  questsToDo: PlannerQuest[];
  /** Highest level still needed in each skill, across the target and the quests before it. */
  skillGaps: SkillGap[];
  /** Highest quest point requirement on the path, if any is not met yet. */
  questPoints: { required: number; current: number; fromPath: number } | null;
  /** Text requirements on the path, which RuneDex does not check. */
  uncheckedCount: number;
  /** Quests on the path whose requirements are unknown. */
  unknownRequirements: string[];
}

export type QuestIndex = ReadonlyMap<string, PlannerQuest>;

export function indexQuests(quests: readonly PlannerQuest[]): QuestIndex {
  return new Map(quests.map((quest) => [quest.title, quest]));
}

function partsOf(quests: readonly PlannerQuest[]): Map<string, string[]> {
  const parts = new Map<string, string[]>();
  for (const quest of quests) {
    if (quest.partOf) parts.set(quest.partOf, [...(parts.get(quest.partOf) ?? []), quest.title]);
  }
  return parts;
}

/**
 * Marked quests plus what follows directly from how quests in parts work: a finished parent
 * means every part is finished, and finishing every part finishes the parent.
 */
export function effectiveCompleted(
  quests: readonly PlannerQuest[],
  marked: ReadonlySet<string>,
): Set<string> {
  const completed = new Set(marked);
  for (const [parent, parts] of partsOf(quests)) {
    if (completed.has(parent)) for (const part of parts) completed.add(part);
    else if (parts.every((part) => completed.has(part))) completed.add(parent);
  }
  return completed;
}

/** Quest points from completed quests; a quest in parts earns its points through its parts. */
export function questPointsEarned(
  quests: readonly PlannerQuest[],
  completed: ReadonlySet<string>,
): number {
  const parents = partsOf(quests);
  return quests.reduce(
    (total, quest) =>
      completed.has(quest.title) && !parents.has(quest.title) ? total + quest.questPoints : total,
    0,
  );
}

/** Points on offer across all quests, counted the same way. */
export function totalQuestPoints(quests: readonly PlannerQuest[]): number {
  return questPointsEarned(quests, new Set(quests.map((quest) => quest.title)));
}

function evaluateRequirement(
  requirement: QuestRequirementInput,
  progress: QuestProgress,
  questPoints: number,
): EvaluatedRequirement {
  switch (requirement.kind) {
    case 'skill': {
      const current = progress.levels[requirement.skill] ?? null;
      if (current === null) return { requirement, status: 'unknown', current };
      return { requirement, status: current >= requirement.level ? 'met' : 'unmet', current };
    }
    case 'quest':
      return {
        requirement,
        status: progress.completed.has(requirement.title) ? 'met' : 'unmet',
        current: null,
      };
    case 'questPoints':
      return {
        requirement,
        status: questPoints >= requirement.points ? 'met' : 'unmet',
        current: questPoints,
      };
    case 'other':
      return { requirement, status: 'unchecked', current: null };
  }
}

/**
 * Checks one quest against the player's progress. `progress.completed` should already include
 * derived completions (see `effectiveCompleted`).
 */
export function evaluateQuest(
  quest: PlannerQuest,
  progress: QuestProgress,
  questPoints: number,
): QuestEvaluation {
  const requirements = (quest.requirements ?? []).map((requirement) =>
    evaluateRequirement(requirement, progress, questPoints),
  );
  const uncheckedCount = requirements.filter((entry) => entry.status === 'unchecked').length;
  let status: QuestStatus;
  if (progress.completed.has(quest.title)) status = 'done';
  else if (requirements.some((entry) => entry.status === 'unmet')) status = 'blocked';
  else if (quest.requirements === null || requirements.some((entry) => entry.status === 'unknown'))
    status = 'unknown';
  else status = 'ready';
  return { status, requirements, uncheckedCount };
}

export function evaluateQuests(
  quests: readonly PlannerQuest[],
  progress: QuestProgress,
): Map<string, QuestEvaluation> {
  const questPoints = questPointsEarned(quests, progress.completed);
  return new Map(quests.map((quest) => [quest.title, evaluateQuest(quest, progress, questPoints)]));
}

function questPrerequisites(quest: PlannerQuest): string[] {
  return (quest.requirements ?? []).flatMap((requirement) =>
    requirement.kind === 'quest' ? [requirement.title] : [],
  );
}

/** Prerequisite cycles, each as the titles around the loop. Valid data has none. */
export function findQuestCycles(quests: readonly PlannerQuest[]): string[][] {
  const index = indexQuests(quests);
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  const visit = (title: string) => {
    state.set(title, 'visiting');
    stack.push(title);
    const quest = index.get(title);
    for (const next of quest ? questPrerequisites(quest) : []) {
      const seen = state.get(next);
      if (seen === 'visiting') cycles.push(stack.slice(stack.indexOf(next)));
      else if (seen === undefined && index.has(next)) visit(next);
    }
    stack.pop();
    state.set(title, 'done');
  };
  for (const quest of quests) if (!state.has(quest.title)) visit(quest.title);
  return cycles;
}

/** Quest prerequisites that are not in the list (missing metadata). */
export function findMissingPrerequisites(
  quests: readonly PlannerQuest[],
): { quest: string; missing: string }[] {
  const index = indexQuests(quests);
  return quests.flatMap((quest) =>
    questPrerequisites(quest)
      .filter((title) => !index.has(title))
      .map((missing) => ({ quest: quest.title, missing })),
  );
}

/**
 * Everything between the player and a quest: the unfinished prerequisite quests in an order
 * that works, and the highest level still needed in each skill along the way. Finished quests
 * are not expanded (their own prerequisites were met to finish them). Null for unknown titles.
 */
export function planQuest(
  title: string,
  quests: readonly PlannerQuest[],
  progress: QuestProgress,
): QuestPath | null {
  const index = indexQuests(quests);
  const target = index.get(title);
  if (!target) return null;
  if (progress.completed.has(title)) {
    return {
      questsToDo: [],
      skillGaps: [],
      questPoints: null,
      uncheckedCount: 0,
      unknownRequirements: [],
    };
  }

  const ordered: PlannerQuest[] = [];
  const visited = new Set<string>();
  const visit = (quest: PlannerQuest) => {
    // Marking before descending also stops at a cycle instead of looping.
    visited.add(quest.title);
    for (const next of questPrerequisites(quest)) {
      const prerequisite = index.get(next);
      if (prerequisite && !visited.has(next) && !progress.completed.has(next)) visit(prerequisite);
    }
    ordered.push(quest);
  };
  visit(target);
  const questsToDo = ordered.filter((quest) => quest.title !== title);

  const gaps = new Map<string, SkillGap>();
  let questPointsRequired = 0;
  let uncheckedCount = 0;
  const unknownRequirements: string[] = [];
  for (const quest of ordered) {
    if (quest.requirements === null) unknownRequirements.push(quest.title);
    for (const requirement of quest.requirements ?? []) {
      if (requirement.kind === 'other') uncheckedCount += 1;
      if (requirement.kind === 'questPoints') {
        questPointsRequired = Math.max(questPointsRequired, requirement.points);
      }
      if (requirement.kind !== 'skill') continue;
      const current = progress.levels[requirement.skill] ?? null;
      if (current !== null && current >= requirement.level) continue;
      const existing = gaps.get(requirement.skill);
      if (!existing || requirement.level > existing.level) {
        gaps.set(requirement.skill, {
          skill: requirement.skill,
          level: requirement.level,
          current,
          boostable: requirement.boostable,
          quest: quest.title,
        });
      }
    }
  }

  const currentQuestPoints = questPointsEarned(quests, progress.completed);
  const parents = partsOf(quests);
  const fromPath = questsToDo.reduce(
    (total, quest) => (parents.has(quest.title) ? total : total + quest.questPoints),
    0,
  );

  return {
    questsToDo,
    skillGaps: [...gaps.values()].sort(
      (a, b) =>
        b.level - (b.current ?? 0) - (a.level - (a.current ?? 0)) || a.skill.localeCompare(b.skill),
    ),
    questPoints:
      questPointsRequired > currentQuestPoints
        ? { required: questPointsRequired, current: currentQuestPoints, fromPath }
        : null,
    uncheckedCount,
    unknownRequirements,
  };
}
