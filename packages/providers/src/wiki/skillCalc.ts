import {
  SKILLS,
  SKILL_CALC_SKILLS,
  skillActionSchema,
  skillCalcModuleTitle,
  type SkillAction,
  type SkillCalcSkill,
} from '@runedex/contracts';
import { z } from 'zod';
import type { CircuitBreaker } from '../circuitBreaker';
import { ProviderError } from '../errors';
import type { FetchLike } from '../http';
import { createResilientGetter } from '../resilientGet';
import type { RetryOptions } from '../retry';
import { LuaParseError, parseLuaDataModule, type LuaValue } from './luaTable';

export const OSRS_WIKI_API_URL = 'https://oldschool.runescape.wiki/api.php';

const PROVIDER_NAME = 'OSRS Wiki';

/** Tolerate a few odd entries per module, but treat more as a format change. */
export const MAX_INVALID_ACTION_FRACTION = 0.05;

export interface SkillCalcClientOptions {
  userAgent: string;
  fetch?: FetchLike;
  apiUrl?: string;
  timeoutMs?: number;
  retry?: RetryOptions;
  breaker?: CircuitBreaker;
}

export interface SkillCalcModule {
  skill: SkillCalcSkill;
  actions: SkillAction[];
  revisionId: number;
  /** Entries skipped because they did not match the expected shape. */
  skipped: number;
}

export interface SkillCalcResult {
  modules: SkillCalcModule[];
}

export interface SkillCalcClient {
  /** Every skill calculator data module in one request (MediaWiki allows 50 titles). */
  fetchSkillActions(): Promise<SkillCalcResult>;
}

/** MediaWiki `action=query&prop=revisions` response, formatversion=2 (verified 14 Dec 2026). */
const revisionsResponseSchema = z.object({
  query: z.object({
    pages: z.array(
      z.object({
        title: z.string(),
        missing: z.boolean().optional(),
        revisions: z
          .array(
            z.object({
              revid: z.number().int().positive(),
              slots: z.object({ main: z.object({ content: z.string() }) }),
            }),
          )
          .optional(),
      }),
    ),
  }),
});

/** Raw calculator entry: only the fields RuneDex uses; others (materials, pic…) are ignored. */
const rawEntrySchema = z.object({
  name: z.string().trim().min(1),
  title: z.string().trim().min(1).optional(),
  level: z.number(),
  xp: z.number(),
  members: z.string().optional(),
  type: z.string().trim().min(1).optional(),
});

const SKILL_NAMES = new Map<string, string>(SKILLS.map((skill) => [skill.key, skill.name]));

function moduleTitleFor(skill: SkillCalcSkill): string {
  return skillCalcModuleTitle(SKILL_NAMES.get(skill) ?? skill);
}

function membersFlag(value: string | undefined): boolean | null {
  const normalised = value?.trim().toLowerCase();
  if (normalised === 'yes') return true;
  if (normalised === 'no') return false;
  return null;
}

function toAction(entry: LuaValue): SkillAction | null {
  const raw = rawEntrySchema.safeParse(entry);
  if (!raw.success) return null;
  const { name, title, level, xp, members, type } = raw.data;
  const action = skillActionSchema.safeParse({
    name,
    label: title && title !== name ? title : null,
    level,
    xp,
    members: membersFlag(members),
    category: type ?? null,
  });
  return action.success ? action.data : null;
}

function normaliseModule(
  skill: SkillCalcSkill,
  source: string,
  revisionId: number,
): SkillCalcModule {
  let parsed: LuaValue;
  try {
    parsed = parseLuaDataModule(source);
  } catch (error) {
    if (error instanceof LuaParseError) {
      throw new ProviderError('schemaChanged', `${moduleTitleFor(skill)} is not a data table`, {
        cause: error,
      });
    }
    throw error;
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new ProviderError('schemaChanged', `${moduleTitleFor(skill)} is not a list of entries`);
  }

  const actions: SkillAction[] = [];
  for (const entry of parsed) {
    const action = toAction(entry);
    if (action) actions.push(action);
  }
  const skipped = parsed.length - actions.length;
  if (skipped / parsed.length > MAX_INVALID_ACTION_FRACTION) {
    throw new ProviderError(
      'schemaChanged',
      `${moduleTitleFor(skill)} format changed: ${skipped} of ${parsed.length} entries not recognised`,
    );
  }
  actions.sort((a, b) => a.level - b.level || a.xp - b.xp || a.name.localeCompare(b.name));
  return { skill, actions, revisionId, skipped };
}

/** Maps the MediaWiki response back to skills; every requested module must be present. */
export function normaliseSkillCalcResponse(json: unknown): SkillCalcResult {
  const response = revisionsResponseSchema.safeParse(json);
  if (!response.success) {
    throw new ProviderError('schemaChanged', 'Wiki revisions response not recognised');
  }
  const byTitle = new Map(response.data.query.pages.map((page) => [page.title, page]));

  const modules = SKILL_CALC_SKILLS.map((skill) => {
    const page = byTitle.get(moduleTitleFor(skill));
    const revision = page?.revisions?.[0];
    if (!page || page.missing || !revision) {
      throw new ProviderError('schemaChanged', `${moduleTitleFor(skill)} is missing`);
    }
    return normaliseModule(skill, revision.slots.main.content, revision.revid);
  });
  return { modules };
}

export function skillCalcRequestUrl(apiUrl: string = OSRS_WIKI_API_URL): string {
  const params = new URLSearchParams({
    action: 'query',
    prop: 'revisions',
    rvprop: 'content|ids',
    rvslots: 'main',
    titles: SKILL_CALC_SKILLS.map(moduleTitleFor).join('|'),
    format: 'json',
    formatversion: '2',
  });
  return `${apiUrl}?${params.toString()}`;
}

export function createSkillCalcClient(options: SkillCalcClientOptions): SkillCalcClient {
  const getter = createResilientGetter({
    providerName: PROVIDER_NAME,
    userAgent: options.userAgent,
    timeoutMs: options.timeoutMs ?? 20_000,
    ...(options.fetch && { fetch: options.fetch }),
    ...(options.retry && { retry: options.retry }),
    ...(options.breaker && { breaker: options.breaker }),
  });

  return {
    fetchSkillActions: () =>
      getter.getJson(skillCalcRequestUrl(options.apiUrl), normaliseSkillCalcResponse),
  };
}
