import {
  SKILLS,
  type CharacterState,
  type ObservedQuestProgress,
  type QuestProgressState,
  type ReferenceQuest,
  type SkillKey,
} from '@runedex/contracts';
import type { EvaluatedRequirement, QuestEvaluation, QuestStatus } from '@runedex/domain';

const SKILL_NAMES = new Map<string, string>(SKILLS.map(({ key, name }) => [key, name]));
const numberFormat = new Intl.NumberFormat('en-GB');

export type QuestFilter = 'all' | 'ready' | 'done';

export const QUEST_FILTERS: readonly { value: QuestFilter; label: string }[] = [
  { value: 'all', label: 'All quests' },
  { value: 'ready', label: 'Can start' },
  { value: 'done', label: 'Done' },
];

export function skillName(skill: string): string {
  return SKILL_NAMES.get(skill) ?? skill;
}

/** Known levels by skill; unranked Hiscores skills stay unknown (null), never level 1. */
export function levelsFromState(state: CharacterState | null): Record<SkillKey, number | null> {
  return Object.fromEntries(
    SKILLS.map(({ key }) => [key, state?.skills[key]?.level ?? null]),
  ) as Record<SkillKey, number | null>;
}

export interface QuestName {
  name: string;
  /** "Part of Recipe for Disaster" for quests listed in parts. */
  partOf: string | null;
}

/** Parts are wiki subpages ("Parent/Part"); show the part's own name with its parent. */
export function questName(quest: Pick<ReferenceQuest, 'title' | 'partOf'>): QuestName {
  if (quest.partOf && quest.title.startsWith(`${quest.partOf}/`)) {
    return { name: quest.title.slice(quest.partOf.length + 1), partOf: quest.partOf };
  }
  return { name: quest.title, partOf: null };
}

export function questDetail(quest: ReferenceQuest): string {
  const parts = [
    quest.members ? 'Members' : 'Free-to-play',
    quest.difficulty,
    quest.questPoints > 0 ? `${quest.questPoints} QP` : null,
  ];
  return parts.filter((part): part is string => part !== null).join(' · ');
}

/** Domain status plus "started", which only RuneLite sync can report. */
export type QuestDisplayStatus = QuestStatus | 'inProgress';

export const STATUS_LABELS: Readonly<Record<QuestDisplayStatus, string>> = {
  done: 'Done',
  ready: 'Can start',
  blocked: 'Locked',
  unknown: 'Check',
  inProgress: 'Started',
};

export function displayStatus(status: QuestStatus, started: boolean): QuestDisplayStatus {
  return started && status !== 'done' ? 'inProgress' : status;
}

/** Quest states from RuneLite by wiki title. */
export type ObservedStates = ReadonlyMap<string, QuestProgressState>;

export function observedStates(progress: ObservedQuestProgress | null): ObservedStates | null {
  return progress ? new Map(progress.quests.map(({ title, state }) => [title, state])) : null;
}

/**
 * Quests known to be finished. RuneLite's report wins for every quest it covers (it reads the
 * game); the player's marks fill in quests it does not know, and all quests when not synced.
 */
export function finishedTitles(
  marked: ReadonlySet<string>,
  observed: ObservedStates | null,
): Set<string> {
  const finished = new Set<string>();
  for (const title of marked) if (!observed?.has(title)) finished.add(title);
  for (const [title, state] of observed ?? []) if (state === 'finished') finished.add(title);
  return finished;
}

/** Case-insensitive name search, then the status filter. Keeps release order. */
export function searchQuests(
  quests: readonly ReferenceQuest[],
  query: string,
  filter: QuestFilter,
  evaluations: ReadonlyMap<string, QuestEvaluation> | null,
): ReferenceQuest[] {
  const needle = query.trim().toLowerCase();
  return quests.filter((quest) => {
    if (needle && !quest.title.toLowerCase().includes(needle)) return false;
    if (filter === 'all') return true;
    const status = evaluations?.get(quest.title)?.status;
    return filter === 'ready' ? status === 'ready' : status === 'done';
  });
}

export interface RequirementText {
  title: string;
  /** What the player has, when RuneDex knows it. */
  detail: string | null;
}

/**
 * Plain-English wording for one evaluated requirement. `isSynced` says whether a quest's state
 * came from RuneLite, which changes "not marked as done" (unknown) into "not done" (observed).
 */
export function describeRequirement(
  evaluated: EvaluatedRequirement,
  isSynced: (title: string) => boolean = () => false,
): RequirementText {
  const { requirement, status, current } = evaluated;
  switch (requirement.kind) {
    case 'skill': {
      const qualifiers = [
        requirement.boostable === true ? 'boostable' : null,
        requirement.requiredToStart === false ? 'not needed to start' : null,
        requirement.note,
      ].filter((part): part is string => part !== null);
      const have = status === 'unknown' ? 'Your level is unknown' : `You have ${String(current)}`;
      return {
        title: `Level ${requirement.level} ${skillName(requirement.skill)}`,
        detail: [have, ...qualifiers].join(' · '),
      };
    }
    case 'quest': {
      const name = questName({ title: requirement.title, partOf: null }).name;
      const notDone = isSynced(requirement.title) ? 'Not done' : 'Not marked as done';
      return { title: name, detail: status === 'met' ? 'Done' : notDone };
    }
    case 'questPoints':
      return {
        title: `${numberFormat.format(requirement.points)} quest points`,
        detail: `You have ${numberFormat.format(current ?? 0)} from quests done`,
      };
    case 'other':
      return { title: requirement.text, detail: null };
  }
}

/** Short status line for screen readers and the detail header. */
export function statusSentence(evaluation: QuestEvaluation): string {
  switch (evaluation.status) {
    case 'done':
      return 'Done.';
    case 'ready':
      return evaluation.uncheckedCount > 0
        ? 'You meet every requirement RuneDex can check. Check the others below.'
        : 'You meet every requirement.';
    case 'blocked': {
      const unmet = evaluation.requirements.filter((entry) => entry.status === 'unmet').length;
      return `${unmet} requirement${unmet === 1 ? '' : 's'} not met yet.`;
    }
    case 'unknown':
      return 'Some requirements cannot be checked: a level is unknown or the wiki has no data.';
  }
}
