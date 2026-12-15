import { describe, expect, it, vi } from 'vitest';
import type { FetchLike, FetchResponseLike } from '../http';
import type { RetryOptions } from '../retry';
import {
  createQuestClient,
  normaliseQuestData,
  normaliseQuestListPage,
  normaliseQuestRequirementRows,
  parseQuestRequirements,
  questListRequestUrl,
  questRequirementsRequestUrl,
  type QuestListPage,
  type QuestRequirementRow,
} from './quests';

// Synthetic pages and rows in the verified shapes (action=parse tables, Bucket wikitext).
const fastRetry: RetryOptions = {
  maxAttempts: 2,
  baseDelayMs: 1,
  maxDelayMs: 1,
  sleep: () => Promise.resolve(),
};

const HEADER =
  '<tr><th>#</th><th>Name</th><th>Difficulty</th><th>Length</th>' +
  '<th><span><img alt="Quest points" src="x.png"/></span> </th><th>Series</th><th>Release date\n</th></tr>';

interface Row {
  title: string;
  number: string;
  points: string;
  series?: string;
}

function row({ title, number, points, series }: Row): string {
  const escaped = title.replace(/'/g, '&#39;');
  return (
    `<tr data-rowid="${escaped}">\n<td data-sort-value="${number}">${number}\n</td>` +
    `<td><a href="/w/x" title="${escaped}">${escaped}</a></td>` +
    '<td data-sort-value="2">Intermediate\n</td><td data-sort-value="2">Short</td>' +
    `<td>${points}</td>` +
    (series
      ? `<td><a href="/w/Quests/Series">${series}</a>, #1\n</td>`
      : '<td class="table-na"><small>N/A</small>\n</td>') +
    '<td><a href="/w/1_May">1 May</a> <a href="/w/2026">2026</a>\n</td></tr>'
  );
}

function listPage(rows: Row[], revisionId: number, header = HEADER): QuestListPage {
  return {
    revisionId,
    html: `<p>Intro</p><table class="wikitable">\n${header}\n${rows.map(row).join('\n')}\n</table>`,
  };
}

function scp(skill: string, level: number): string {
  return (
    `<span class="scp" data-skill="${skill}" data-level="${level}" style="height:1em;">` +
    `[[File:${skill} icon.png|link=${skill}|alt=${skill}]] ${level} [[${skill}]]</span>`
  );
}

const NOT_BOOSTABLE =
  ' <sup class="nowrap">[<span title="This requirement is not boostable">not boostable</span>]</sup>';
const BOOSTABLE =
  ' <sup class="nowrap">[<span title="This requirement is boostable">boostable</span>]</sup>';
const START =
  ' <sup class="nowrap"><span>[</span><span title="This quest cannot be started without this requirement">required to start</span><span>]</span></sup>';
const NOT_START =
  ' <sup class="nowrap"><span>[</span><span title="This quest can be started without this requirement">not required to start</span><span>]</span></sup>';

const RELEASED = new Set(['Synthetic Prequel', 'Synthetic Middle', "Synthetic Hero's Tale"]);

const parse = (wikitext: string) => parseQuestRequirements(wikitext, 'Synthetic Quest', RELEASED);

describe('parseQuestRequirements', () => {
  it('reads tagged skills with boost and start markers', () => {
    expect(
      parse(
        `*${scp('Agility', 35)}${BOOSTABLE}${NOT_START}\n*${scp('Slayer', 18)}${NOT_BOOSTABLE}${START}`,
      ),
    ).toEqual([
      {
        kind: 'skill',
        skill: 'agility',
        level: 35,
        boostable: true,
        requiredToStart: false,
        note: null,
      },
      {
        kind: 'skill',
        skill: 'slayer',
        level: 18,
        boostable: false,
        requiredToStart: true,
        note: null,
      },
    ]);
  });

  it('keeps wording next to a level as a note and drops footnote markers', () => {
    const marker = '\u007f\'"`UNIQ--ref-0000007F-QINU`"\'\u007f';
    expect(parse(`* ${scp('Agility', 15)} (47 is recommended)${NOT_BOOSTABLE}`)).toEqual([
      expect.objectContaining({ skill: 'agility', note: '(47 is recommended)' }),
    ]);
    expect(parse(`* ${scp('Crafting', 20)}   ${marker}`)).toEqual([
      expect.objectContaining({ skill: 'crafting', note: null, boostable: null }),
    ]);
  });

  it('turns quest points into their own requirement and other tags into text', () => {
    expect(parse(`*${scp('Quest points', 32)} [[Quest points]] to enter the guild`)).toEqual([
      { kind: 'questPoints', points: 32 },
    ]);
    expect(parse(`*${scp('Combat level', 85)}`)).toEqual([
      { kind: 'other', text: 'Combat level 85' },
    ]);
  });

  it('takes only direct prerequisites from the quest list', () => {
    const wikitext = [
      '*Completion of the following quests:',
      '**[[Synthetic Middle]]',
      '***[[Synthetic Prequel]]',
      "**[[Synthetic_Hero's_Tale|Hero's Tale]] (second part)",
      '**[[Synthetic Miniquest]]',
      '**The above quests all require the following quests to be completed:',
      '**[[Synthetic Prequel]] started',
      `*${scp('Mining', 40)}`,
    ].join('\n');
    expect(parse(wikitext)).toEqual([
      { kind: 'quest', title: 'Synthetic Middle' },
      { kind: 'quest', title: "Synthetic Hero's Tale" },
      { kind: 'other', text: 'Completion of Synthetic Miniquest' },
      { kind: 'other', text: 'Synthetic Prequel started' },
      expect.objectContaining({ kind: 'skill', skill: 'mining', level: 40 }),
    ]);
  });

  it('reads single-quest lines, including the quest point icon form', () => {
    const icon =
      '<span class="scp" data-skill="Quest points" style="height:1em;">[[File:Quest point icon.png|link=Quest points]] </span>';
    expect(parse(`* Completion of ${icon} [[Synthetic Prequel]]${START}`)).toEqual([
      { kind: 'quest', title: 'Synthetic Prequel' },
    ]);
    expect(parse('*Completed [[Synthetic Middle]] quest')).toEqual([
      { kind: 'quest', title: 'Synthetic Middle' },
    ]);
    expect(parse('*Completed [[Synthetic Miniquest]]')).toEqual([
      { kind: 'other', text: 'Completed Synthetic Miniquest' },
    ]);
  });

  it('keeps everything else as plain text and skips headings and "None"', () => {
    const wikitext = [
      "'''To complete all chapters of the quest:'''",
      "*The ability to defeat a level 83 [[Elvarg|dragon]] ''(can be [[safespot]]ted)''",
      '*Access to [[Keldagrim]] &amp; more',
      'None',
    ].join('\n');
    expect(parse(wikitext)).toEqual([
      { kind: 'other', text: 'The ability to defeat a level 83 dragon (can be Safespotted)' },
      { kind: 'other', text: 'Access to Keldagrim & more' },
    ]);
    expect(parse('None')).toEqual([]);
  });

  it('removes duplicates and self-references', () => {
    const wikitext =
      '*Completion of the following quests:\n**[[Synthetic Prequel]]\n**[[Synthetic Prequel]]\n**[[Synthetic Quest]]';
    expect(
      parseQuestRequirements(
        wikitext,
        'Synthetic Quest',
        new Set(['Synthetic Prequel', 'Synthetic Quest']),
      ),
    ).toEqual([{ kind: 'quest', title: 'Synthetic Prequel' }]);
  });
});

const FREE = listPage(
  [
    { title: 'Synthetic Prequel', number: '1', points: '1' },
    { title: 'Synthetic Middle', number: '2', points: '2', series: 'Synthetic' },
  ],
  101,
);
const MEMBERS = listPage(
  [
    { title: 'Synthetic Saga', number: '10', points: '3' },
    { title: 'Synthetic Saga/Part two', number: '10.2', points: '1' },
    { title: 'Synthetic Saga/Part one', number: '10.1', points: '1' },
    { title: "Synthetic Hero's Tale", number: '3', points: '1' },
  ],
  102,
);
const ROWS: QuestRequirementRow[] = [
  { title: 'Synthetic Prequel', requirements: 'None' },
  { title: 'Synthetic Middle', requirements: '*Completion of [[Synthetic Prequel]]' },
  { title: 'Synthetic Saga', requirements: '*Something that is replaced by the parts' },
  { title: 'Synthetic Saga/Part one', requirements: `*${scp('Cooking', 10)}` },
  { title: 'Synthetic Saga/Part two', requirements: '*Completion of [[Synthetic Saga/Part one]]' },
  { title: "Synthetic Hero's Tale", requirements: `*${scp('Quest points', 3)}` },
  { title: 'Synthetic Miniquest', requirements: 'None' },
];

describe('normaliseQuestData', () => {
  it('lists released quests by number with membership from the list they are on', () => {
    const result = normaliseQuestData(FREE, MEMBERS, ROWS);
    expect(result.quests.map((quest) => [quest.title, quest.number, quest.members])).toEqual([
      ['Synthetic Prequel', '1', false],
      ['Synthetic Middle', '2', false],
      ["Synthetic Hero's Tale", '3', true],
      ['Synthetic Saga', '10', true],
      ['Synthetic Saga/Part one', '10.1', true],
      ['Synthetic Saga/Part two', '10.2', true],
    ]);
    expect(result.sourceRevisions).toEqual({ freeToPlayList: 101, membersList: 102 });
    expect(result.missingRequirements).toBe(0);
    expect(result.quests[1]).toMatchObject({
      difficulty: 'Intermediate',
      length: 'Short',
      questPoints: 2,
      series: 'Synthetic, #1',
      requirements: [{ kind: 'quest', title: 'Synthetic Prequel' }],
    });
  });

  it('makes a quest listed in parts require its parts', () => {
    const quests = normaliseQuestData(FREE, MEMBERS, ROWS).quests;
    const saga = quests.find((quest) => quest.title === 'Synthetic Saga');
    expect(saga?.requirements).toEqual([
      { kind: 'quest', title: 'Synthetic Saga/Part one' },
      { kind: 'quest', title: 'Synthetic Saga/Part two' },
    ]);
    expect(quests.find((quest) => quest.title === 'Synthetic Saga/Part two')).toMatchObject({
      partOf: 'Synthetic Saga',
      requirements: [{ kind: 'quest', title: 'Synthetic Saga/Part one' }],
    });
  });

  it('stores missing requirements as unknown, up to a limit', () => {
    const many = Array.from({ length: 30 }, (_, index) => ({
      title: `Synthetic ${index}`,
      number: String(index + 100),
      points: '1',
    }));
    const rows = many.slice(1).map(({ title }) => ({ title, requirements: 'None' }));
    const result = normaliseQuestData(listPage(many, 1), MEMBERS, [...rows, ...ROWS]);
    expect(result.missingRequirements).toBe(1);
    expect(result.quests.find((quest) => quest.title === 'Synthetic 0')?.requirements).toBeNull();
    expect(() => normaliseQuestData(listPage(many, 1), MEMBERS, rows.slice(5))).toThrow(
      /no requirements data/,
    );
  });

  it('fails on a changed table', () => {
    const changedHeader = HEADER.replace('<th>Series</th>', '<th>Quest series</th>');
    expect(() =>
      normaliseQuestData(
        listPage([{ title: 'Synthetic Prequel', number: '1', points: '1' }], 1, changedHeader),
        MEMBERS,
        ROWS,
      ),
    ).toThrow(/columns changed/);
    const badPoints = listPage([{ title: 'Synthetic Prequel', number: '1', points: 'one' }], 1);
    expect(() => normaliseQuestData(badPoints, MEMBERS, ROWS)).toThrow(/quest points/);
    expect(() => normaliseQuestData(FREE, FREE, ROWS)).toThrow(/more than once/);
    const sameNumber = listPage([{ title: 'Synthetic Other', number: '3', points: '1' }], 1);
    expect(() => normaliseQuestData(sameNumber, MEMBERS, ROWS)).toThrow(/share a number/);
  });
});

describe('response validation', () => {
  it('accepts parse and Bucket responses and rejects others', () => {
    expect(
      normaliseQuestListPage({
        parse: { title: 'Quests/Members', pageid: 1, revid: 7, text: '<p/>' },
      }),
    ).toEqual({ revisionId: 7, html: '<p/>' });
    expect(() => normaliseQuestListPage({ error: { code: 'missingtitle' } })).toThrow(
      /not recognised/,
    );
    expect(
      normaliseQuestRequirementRows({
        bucketQuery: 'x',
        bucket: [{ page_name: 'Synthetic_Prequel', requirements: 'None' }, { page_name: 'Empty' }],
      }),
    ).toEqual([
      { title: 'Synthetic Prequel', requirements: 'None' },
      { title: 'Empty', requirements: null },
    ]);
    expect(() => normaliseQuestRequirementRows({ error: 'Bucket quest does not exist.' })).toThrow(
      /not recognised/,
    );
  });

  it('builds the documented request URLs', () => {
    const list = new URL(questListRequestUrl('Quests/Members'));
    expect(list.searchParams.get('action')).toBe('parse');
    expect(list.searchParams.get('page')).toBe('Quests/Members');
    expect(list.searchParams.get('prop')).toBe('text|revid');
    const bucket = new URL(questRequirementsRequestUrl());
    expect(bucket.searchParams.get('query')).toBe(
      "bucket('quest').select('page_name','requirements').limit(2000).run()",
    );
  });
});

function respond(status: number, body = ''): FetchResponseLike {
  return { status, text: () => Promise.resolve(body) };
}

describe('createQuestClient', () => {
  it('fetches both lists and the Bucket in turn with the User-Agent', async () => {
    const parseBody = (page: QuestListPage, title: string) =>
      JSON.stringify({ parse: { title, pageid: 1, revid: page.revisionId, text: page.html } });
    const fetch = vi.fn<FetchLike>((url) => {
      const query = new URL(url).searchParams;
      if (query.get('page') === 'Quests/Free-to-play') {
        return Promise.resolve(respond(200, parseBody(FREE, 'Quests/Free-to-play')));
      }
      if (query.get('page') === 'Quests/Members') {
        return Promise.resolve(respond(200, parseBody(MEMBERS, 'Quests/Members')));
      }
      const bucket = ROWS.map(({ title, requirements }) => ({ page_name: title, requirements }));
      return Promise.resolve(respond(200, JSON.stringify({ bucket })));
    });
    const client = createQuestClient({ userAgent: 'RuneDex-test/1.0', fetch, retry: fastRetry });

    const result = await client.fetchQuests();
    expect(result.quests).toHaveLength(6);
    expect(fetch).toHaveBeenCalledTimes(3);
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.headers).toMatchObject({ 'User-Agent': 'RuneDex-test/1.0' });
  });
});
