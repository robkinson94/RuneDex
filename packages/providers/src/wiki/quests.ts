import {
  SKILLS,
  referenceQuestSchema,
  type QuestRequirement,
  type ReferenceQuest,
  type SkillKey,
} from '@runedex/contracts';
import { z } from 'zod';
import type { CircuitBreaker } from '../circuitBreaker';
import { ProviderError } from '../errors';
import type { FetchLike } from '../http';
import { createResilientGetter } from '../resilientGet';
import type { RetryOptions } from '../retry';
import { OSRS_WIKI_API_URL } from './skillCalc';
import { decodeEntities, normaliseTitle, stripNotes, wikitextToPlain } from './wikitext';

const PROVIDER_NAME = 'OSRS Wiki';

/**
 * The wiki's own quest lists (verified 15 December 2026). Their tables are generated from each
 * quest's infobox and exclude miniquests, future content and guide subpages, so they define
 * which quests are released and whether they are members-only.
 */
export const QUEST_LIST_PAGES = {
  freeToPlayList: 'Quests/Free-to-play',
  membersList: 'Quests/Members',
} as const;

/** Columns of the generated quest tables; a different header means the format changed. */
const EXPECTED_HEADER = ['#', 'Name', 'Difficulty', 'Length', '', 'Series', 'Release date'];

/** Bucket rows asked for; reaching it would mean the list may be cut short. */
const BUCKET_LIMIT = 2_000;

/** Tolerate a quest or two without requirements data, but treat more as a format change. */
export const MAX_MISSING_REQUIREMENTS_FRACTION = 0.05;

const MAX_OTHER_TEXT = 500;

export interface QuestClientOptions {
  userAgent: string;
  fetch?: FetchLike;
  apiUrl?: string;
  timeoutMs?: number;
  retry?: RetryOptions;
  breaker?: CircuitBreaker;
}

export interface QuestListPage {
  revisionId: number;
  html: string;
}

export interface QuestRequirementRow {
  title: string;
  requirements: string | null;
}

export interface QuestDataResult {
  quests: ReferenceQuest[];
  sourceRevisions: { freeToPlayList: number; membersList: number };
  /** Released quests the requirements table had no entry for (stored as unknown). */
  missingRequirements: number;
}

export interface QuestClient {
  /** Three requests: both quest list pages and the quest requirements Bucket. */
  fetchQuests(): Promise<QuestDataResult>;
}

/** MediaWiki `action=parse&prop=text|revid`, formatversion=2 (verified 15 Dec 2026). */
const parseResponseSchema = z.object({
  parse: z.object({
    title: z.string(),
    revid: z.number().int().positive(),
    text: z.string(),
  }),
});

/** Bucket API response for `bucket('quest')` (verified 15 Dec 2026). */
const bucketResponseSchema = z.object({
  bucket: z.array(
    z.object({
      page_name: z.string().min(1),
      requirements: z.string().optional(),
    }),
  ),
});

export function normaliseQuestListPage(json: unknown): QuestListPage {
  const response = parseResponseSchema.safeParse(json);
  if (!response.success) {
    throw new ProviderError('schemaChanged', 'Wiki parse response not recognised');
  }
  return { revisionId: response.data.parse.revid, html: response.data.parse.text };
}

export function normaliseQuestRequirementRows(json: unknown): QuestRequirementRow[] {
  const response = bucketResponseSchema.safeParse(json);
  if (!response.success) {
    throw new ProviderError('schemaChanged', 'Wiki quest Bucket response not recognised');
  }
  if (response.data.bucket.length >= BUCKET_LIMIT) {
    throw new ProviderError('schemaChanged', 'Wiki quest Bucket reached the row limit');
  }
  return response.data.bucket.map((row) => ({
    title: normaliseTitle(row.page_name),
    requirements: row.requirements ?? null,
  }));
}

// ---------------------------------------------------------------------------------------------
// Quest list tables

interface ListedQuest {
  title: string;
  number: string;
  difficulty: string | null;
  length: string | null;
  questPoints: number;
  series: string | null;
}

const ROW = /<tr data-rowid="([^"]*)">([\s\S]*?)<\/tr>/g;
const CELL = /<td\b[^>]*>([\s\S]*?)<\/td>/g;
const HEADER_CELL = /<th\b[^>]*>([\s\S]*?)<\/th>/g;

function cellText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

function optionalText(value: string): string | null {
  return value === '' || value === 'N/A' ? null : value;
}

function parseQuestTable(page: QuestListPage, listName: string): ListedQuest[] {
  const firstRow = page.html.indexOf('<tr data-rowid=');
  const tableStart = page.html.lastIndexOf('<table', firstRow);
  if (firstRow === -1 || tableStart === -1) {
    throw new ProviderError('schemaChanged', `${listName} has no quest table`);
  }
  const header = [...page.html.slice(tableStart, firstRow).matchAll(HEADER_CELL)].map((match) =>
    cellText(match[1] ?? ''),
  );
  if (JSON.stringify(header) !== JSON.stringify(EXPECTED_HEADER)) {
    throw new ProviderError('schemaChanged', `${listName} table columns changed`);
  }

  return [...page.html.matchAll(ROW)].map((row) => {
    const title = normaliseTitle(row[1] ?? '');
    const cells = [...(row[2] ?? '').matchAll(CELL)].map((cell) => cellText(cell[1] ?? ''));
    const [number = '', , difficulty = '', length = '', points = '', series = ''] = cells;
    if (cells.length !== EXPECTED_HEADER.length || !/^\d+(\.\d+)?$/.test(number)) {
      throw new ProviderError('schemaChanged', `${listName} row not recognised`);
    }
    if (!/^\d+$/.test(points)) {
      throw new ProviderError('schemaChanged', `${listName} quest points not recognised`);
    }
    return {
      title,
      number,
      difficulty: optionalText(difficulty),
      length: optionalText(length),
      questPoints: Number(points),
      series: optionalText(series),
    };
  });
}

// ---------------------------------------------------------------------------------------------
// Requirements

const SKILL_KEYS_BY_NAME = new Map<string, SkillKey>(
  SKILLS.map((skill) => [skill.name.toLowerCase(), skill.key]),
);
const QUEST_POINTS_NAMES = new Set(['quest points', 'quest point']);

const SCP_SPAN = /^<span class="scp"([^>]*)>([\s\S]*?)<\/span>([\s\S]*)$/;
const SCP_ICON_ONLY = /<span class="scp"(?![^>]*data-level)[^>]*>[\s\S]*?<\/span>/g;
const LEADING_LINK = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]([\s\S]*)$/;
const SINGLE_QUEST =
  /^(?:completion of|completed)\s+\[\[([^\]|]+)(?:\|[^\]]*)?\]\](?:\s+quest)?\.?$/i;
const QUEST_LIST_HEADER =
  /^(?:completions? of|must have completed|completion \(or partial completion where stated\) of)\s+(?:all\s+)?the following quests?:?$/i;

function attribute(attributes: string, name: string): string | null {
  const match = new RegExp(`${name}="([^"]*)"`).exec(attributes);
  return match ? decodeEntities(match[1] ?? '') : null;
}

function marker(line: string, yes: string, no: string): boolean | null {
  if (line.includes(`title="${yes}"`)) return true;
  if (line.includes(`title="${no}"`)) return false;
  return null;
}

function otherRequirement(text: string): QuestRequirement | null {
  const plain = wikitextToPlain(text);
  if (plain === '' || plain.toLowerCase() === 'none') return null;
  const clipped =
    plain.length > MAX_OTHER_TEXT ? `${plain.slice(0, MAX_OTHER_TEXT - 1).trimEnd()}…` : plain;
  return { kind: 'other', text: clipped };
}

/** A depth-one line starting with a tagged skill requirement, or null if it is not one. */
function skillLine(rawLine: string, body: string): QuestRequirement | null | undefined {
  const span = SCP_SPAN.exec(body);
  if (!span) return undefined;
  const attributes = span[1] ?? '';
  const displayName = attribute(attributes, 'data-skill')?.trim() ?? '';
  const name = displayName.toLowerCase();
  const levelText = attribute(attributes, 'data-level')?.replace(/,/g, '').trim() ?? '';
  if (!/^\d+$/.test(levelText)) return undefined;
  const level = Number(levelText);

  if (QUEST_POINTS_NAMES.has(name)) return { kind: 'questPoints', points: level };
  const skill = SKILL_KEYS_BY_NAME.get(name);
  // Tagged but not a skill RuneDex tracks, such as "Combat level".
  if (!skill) return otherRequirement(`${displayName} ${level}`);

  const rest = wikitextToPlain(span[3] ?? '').replace(/^[\s,:;–-]+/, '');
  const note = rest === '' || rest.toLowerCase() === name ? null : rest;
  return {
    kind: 'skill',
    skill,
    level,
    boostable: marker(
      rawLine,
      'This requirement is boostable',
      'This requirement is not boostable',
    ),
    requiredToStart: marker(
      rawLine,
      'This quest cannot be started without this requirement',
      'This quest can be started without this requirement',
    ),
    note: note && note.length > 300 ? `${note.slice(0, 299).trimEnd()}…` : note,
  };
}

/**
 * Turns one quest's requirements wikitext into structured requirements. Skill levels and quest
 * points come from the wiki's tagged spans; prerequisites are the direct entries of the
 * "Completion of the following quests" list (deeper levels repeat their own prerequisites).
 * Everything else is kept as plain text and never evaluated.
 */
export function parseQuestRequirements(
  wikitext: string,
  title: string,
  releasedTitles: ReadonlySet<string>,
): QuestRequirement[] {
  const requirements: QuestRequirement[] = [];
  const seen = new Set<string>();
  const add = (requirement: QuestRequirement | null) => {
    if (!requirement) return;
    const key = JSON.stringify(requirement);
    if (seen.has(key)) return;
    seen.add(key);
    requirements.push(requirement);
  };
  const isSelf = (target: string) => normaliseTitle(target) === title;
  const questRequirement = (target: string): QuestRequirement | null => {
    const prerequisite = normaliseTitle(target);
    return releasedTitles.has(prerequisite) ? { kind: 'quest', title: prerequisite } : null;
  };

  let inQuestList = false;
  for (const rawLine of wikitext.split('\n')) {
    const bullets = /^(\*+)\s*/.exec(rawLine);
    const depth = bullets ? (bullets[1] ?? '').length : 0;
    const body = stripNotes(rawLine.slice(bullets ? bullets[0].length : 0)).trim();
    if (body === '') continue;

    if (depth <= 1) {
      inQuestList = false;
      const plain = wikitextToPlain(body);
      // An unbulleted heading such as "To complete all chapters of the quest:".
      if (depth === 0 && plain.endsWith(':')) continue;
      if (QUEST_LIST_HEADER.test(plain)) {
        inQuestList = true;
        continue;
      }
      const single = SINGLE_QUEST.exec(body.replace(SCP_ICON_ONLY, '').replace(/\s+/g, ' '));
      if (single) {
        if (isSelf(single[1] ?? '')) continue;
        add(questRequirement(single[1] ?? '') ?? otherRequirement(body));
        continue;
      }
      const skill = skillLine(rawLine, body);
      if (skill !== undefined) {
        add(skill);
        continue;
      }
      add(otherRequirement(body));
    } else if (inQuestList) {
      // Deeper entries repeat the prerequisites' own prerequisites; the graph covers them.
      if (depth > 2) continue;
      const link = LEADING_LINK.exec(body);
      const remainder = wikitextToPlain(link?.[2] ?? '');
      if (link && /^(\(.*\))?$/.test(remainder)) {
        if (isSelf(link[1] ?? '')) continue;
        // Not a released quest (a miniquest, say): keep it, worded as a prerequisite.
        add(questRequirement(link[1] ?? '') ?? otherRequirement(`Completion of ${body}`));
        continue;
      }
      // A sub-heading such as "The above quests all require the following quests:".
      if (wikitextToPlain(body).endsWith(':')) continue;
      add(otherRequirement(body));
    } else {
      add(otherRequirement(body));
    }
  }
  return requirements;
}

// ---------------------------------------------------------------------------------------------
// Whole data set

function compareNumbers(a: string, b: string): number {
  const [aMajor = 0, aMinor = 0] = a.split('.').map(Number);
  const [bMajor = 0, bMinor = 0] = b.split('.').map(Number);
  return aMajor - bMajor || aMinor - bMinor;
}

export function normaliseQuestData(
  freeToPlay: QuestListPage,
  members: QuestListPage,
  rows: readonly QuestRequirementRow[],
): QuestDataResult {
  const listed = [
    ...parseQuestTable(freeToPlay, QUEST_LIST_PAGES.freeToPlayList).map((quest) => ({
      ...quest,
      members: false,
    })),
    ...parseQuestTable(members, QUEST_LIST_PAGES.membersList).map((quest) => ({
      ...quest,
      members: true,
    })),
  ];
  if (listed.length === 0) throw new ProviderError('schemaChanged', 'No quests listed');
  const releasedTitles = new Set(listed.map((quest) => quest.title));
  if (releasedTitles.size !== listed.length) {
    throw new ProviderError('schemaChanged', 'A quest is listed more than once');
  }
  // The app links to quests by number, so numbers must identify them.
  if (new Set(listed.map((quest) => quest.number)).size !== listed.length) {
    throw new ProviderError('schemaChanged', 'Two quests share a number');
  }

  // Guide subpages can share a page name; the first row with requirements wins.
  const requirementsByTitle = new Map<string, string>();
  for (const row of rows) {
    if (row.requirements !== null && !requirementsByTitle.has(row.title)) {
      requirementsByTitle.set(row.title, row.requirements);
    }
  }

  // Parts are listed as "Parent/Part" subpages next to their parent (Recipe for Disaster).
  const parentOf = (title: string): string | null => {
    const slash = title.indexOf('/');
    const parent = slash > 0 ? title.slice(0, slash) : null;
    return parent && releasedTitles.has(parent) ? parent : null;
  };
  const partsByParent = new Map<string, ListedQuest[]>();
  for (const quest of listed) {
    const parent = parentOf(quest.title);
    if (parent) partsByParent.set(parent, [...(partsByParent.get(parent) ?? []), quest]);
  }

  let missingRequirements = 0;
  const quests = listed.map((quest) => {
    const parts = partsByParent.get(quest.title);
    const wikitext = requirementsByTitle.get(quest.title);
    let requirements: QuestRequirement[] | null;
    if (parts) {
      // Each part carries its own requirements; the whole quest needs every part.
      requirements = [...parts]
        .sort((a, b) => compareNumbers(a.number, b.number))
        .map((part) => ({ kind: 'quest', title: part.title }));
    } else if (wikitext === undefined) {
      missingRequirements += 1;
      requirements = null;
    } else {
      requirements = parseQuestRequirements(wikitext, quest.title, releasedTitles);
    }
    const parsed = referenceQuestSchema.safeParse({
      ...quest,
      partOf: parentOf(quest.title),
      requirements,
    });
    if (!parsed.success) {
      throw new ProviderError('schemaChanged', `Quest data for ${quest.title} not recognised`);
    }
    return parsed.data;
  });

  if (missingRequirements / quests.length > MAX_MISSING_REQUIREMENTS_FRACTION) {
    throw new ProviderError(
      'schemaChanged',
      `${missingRequirements} of ${quests.length} quests have no requirements data`,
    );
  }
  quests.sort((a, b) => compareNumbers(a.number, b.number) || a.title.localeCompare(b.title));

  return {
    quests,
    sourceRevisions: {
      freeToPlayList: freeToPlay.revisionId,
      membersList: members.revisionId,
    },
    missingRequirements,
  };
}

export function questListRequestUrl(page: string, apiUrl: string = OSRS_WIKI_API_URL): string {
  const params = new URLSearchParams({
    action: 'parse',
    page,
    prop: 'text|revid',
    format: 'json',
    formatversion: '2',
  });
  return `${apiUrl}?${params.toString()}`;
}

export function questRequirementsRequestUrl(apiUrl: string = OSRS_WIKI_API_URL): string {
  const params = new URLSearchParams({
    action: 'bucket',
    query: `bucket('quest').select('page_name','requirements').limit(${BUCKET_LIMIT}).run()`,
    format: 'json',
  });
  return `${apiUrl}?${params.toString()}`;
}

export function createQuestClient(options: QuestClientOptions): QuestClient {
  const getter = createResilientGetter({
    providerName: PROVIDER_NAME,
    userAgent: options.userAgent,
    timeoutMs: options.timeoutMs ?? 20_000,
    ...(options.fetch && { fetch: options.fetch }),
    ...(options.retry && { retry: options.retry }),
    ...(options.breaker && { breaker: options.breaker }),
  });

  return {
    // Sequential, not parallel: three small requests a day, one at a time.
    async fetchQuests() {
      const freeToPlay = await getter.getJson(
        questListRequestUrl(QUEST_LIST_PAGES.freeToPlayList, options.apiUrl),
        normaliseQuestListPage,
      );
      const members = await getter.getJson(
        questListRequestUrl(QUEST_LIST_PAGES.membersList, options.apiUrl),
        normaliseQuestListPage,
      );
      const rows = await getter.getJson(
        questRequirementsRequestUrl(options.apiUrl),
        normaliseQuestRequirementRows,
      );
      return normaliseQuestData(freeToPlay, members, rows);
    },
  };
}
