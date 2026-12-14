import { SKILLS, SKILL_CALC_SKILLS } from '@runedex/contracts';
import { describe, expect, it, vi } from 'vitest';
import type { FetchLike, FetchResponseLike } from '../http';
import type { RetryOptions } from '../retry';
import {
  createSkillCalcClient,
  normaliseSkillCalcResponse,
  skillCalcRequestUrl,
} from './skillCalc';

// Synthetic modules in the verified MediaWiki formatversion=2 revisions shape.
const fastRetry: RetryOptions = {
  maxAttempts: 2,
  baseDelayMs: 1,
  maxDelayMs: 1,
  sleep: () => Promise.resolve(),
};

const DEFAULT_MODULE = `return {
  { name = 'Synthetic high', level = 60, xp = 175, members = 'No', type = 'Regular' },
  { name = 'Synthetic low', title = 'Synthetic low (variant)', level = 1, xp = 25,
    members = 'yes', materials = { { name = 'Thing', quantity = (1/2) } } },
}`;

function skillName(key: string): string {
  return SKILLS.find((skill) => skill.key === key)?.name ?? key;
}

function response(overrides: Record<string, string | null> = {}) {
  return {
    batchcomplete: true,
    query: {
      pages: SKILL_CALC_SKILLS.map((skill, index) => {
        const title = `Module:Skill calc/${skillName(skill)}`;
        const content = skill in overrides ? overrides[skill] : DEFAULT_MODULE;
        return content === null
          ? { ns: 828, title, missing: true }
          : {
              pageid: 1000 + index,
              ns: 828,
              title,
              revisions: [
                {
                  revid: 5000 + index,
                  parentid: 4000 + index,
                  slots: { main: { contentmodel: 'Scribunto', content } },
                },
              ],
            };
      }),
    },
  };
}

function respond(status: number, body = ''): FetchResponseLike {
  return { status, text: () => Promise.resolve(body) };
}

describe('normaliseSkillCalcResponse', () => {
  it('normalises every module, sorted by level, with revisions for provenance', () => {
    const { modules } = normaliseSkillCalcResponse(response());
    expect(modules.map((module) => module.skill)).toEqual([...SKILL_CALC_SKILLS]);
    const woodcutting = modules.find((module) => module.skill === 'woodcutting');
    expect(woodcutting?.revisionId).toBeGreaterThan(5000);
    expect(woodcutting?.skipped).toBe(0);
    expect(woodcutting?.actions).toEqual([
      {
        name: 'Synthetic low',
        label: 'Synthetic low (variant)',
        level: 1,
        xp: 25,
        members: true,
        category: null,
      },
      {
        name: 'Synthetic high',
        label: null,
        level: 60,
        xp: 175,
        members: false,
        category: 'Regular',
      },
    ]);
  });

  it('skips a few odd entries but treats widespread failures as a format change', () => {
    const valid = Array.from(
      { length: 40 },
      (_, index) => `{ name = 'Synthetic ${index}', level = 1, xp = 10 }`,
    );
    const oneOdd = `return { ${[...valid, "{ name = 'Odd', level = 1, xp = 'Varies' }"].join(',')} }`;
    const result = normaliseSkillCalcResponse(response({ mining: oneOdd }));
    expect(result.modules.find((module) => module.skill === 'mining')?.skipped).toBe(1);

    const manyOdd = `return { { name = 'A', level = 1, xp = 'Varies' }, { name = 'B', level = 1, xp = 5 } }`;
    expect(() => normaliseSkillCalcResponse(response({ mining: manyOdd }))).toThrow(
      expect.objectContaining({ code: 'schemaChanged' }),
    );
  });

  it('reports missing modules, code instead of data, and unknown responses as format changes', () => {
    for (const json of [
      response({ cooking: null }),
      response({ cooking: 'return { xp = base }' }),
      response({ cooking: 'return {}' }),
      { error: { code: 'badtitle' } },
    ]) {
      expect(() => normaliseSkillCalcResponse(json)).toThrow(
        expect.objectContaining({ code: 'schemaChanged' }),
      );
    }
  });
});

describe('Skill calc client', () => {
  it('requests every module in one call with the User-Agent', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValue(respond(200, JSON.stringify(response())));
    const client = createSkillCalcClient({
      userAgent: 'RuneDex-test (test)',
      fetch: fetchImpl,
      retry: fastRetry,
    });
    const { modules } = await client.fetchSkillActions();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(skillCalcRequestUrl());
    const titles = new URL(url ?? '').searchParams.get('titles')?.split('|');
    expect(titles).toHaveLength(SKILL_CALC_SKILLS.length);
    expect(titles).toContain('Module:Skill calc/Woodcutting');
    expect(init?.headers?.['User-Agent']).toBe('RuneDex-test (test)');
    expect(modules).toHaveLength(SKILL_CALC_SKILLS.length);
  });
});
