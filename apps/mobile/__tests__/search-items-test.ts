import type { ReferenceItem } from '@runedex/contracts';
import { buildSearchIndex, searchItems } from '@/utils/searchItems';

function item(id: number, name: string, members = false): ReferenceItem {
  return {
    id,
    name,
    examine: '',
    members,
    value: null,
    highAlch: null,
    lowAlch: null,
    buyLimit: null,
  };
}

const index = buildSearchIndex([
  item(1, 'Rune scimitar', true),
  item(2, 'Rune'),
  item(3, 'Runite bar', true),
  item(4, 'Adamant scimitar'),
  item(5, 'Bucket of sand'),
  item(6, 'Prune seed', true),
  item(7, 'Amulet of strength (t)'),
]);

const names = (results: ReferenceItem[]) => results.map((result) => result.name);

describe('searchItems', () => {
  it('ranks exact, then prefix, then substring matches', () => {
    expect(names(searchItems(index, 'rune', 'all'))).toEqual([
      'Rune',
      'Rune scimitar',
      'Prune seed',
    ]);
  });

  it('matches word starts and is case and whitespace insensitive', () => {
    expect(names(searchItems(index, '  SCIM ', 'all'))).toEqual([
      'Rune scimitar',
      'Adamant scimitar',
    ]);
  });

  it('matches inside parentheses', () => {
    expect(names(searchItems(index, 't)', 'all'))).toEqual(['Amulet of strength (t)']);
  });

  it('applies the members filter', () => {
    expect(names(searchItems(index, 'scimitar', 'free'))).toEqual(['Adamant scimitar']);
    expect(names(searchItems(index, 'scimitar', 'members'))).toEqual(['Rune scimitar']);
  });

  it('finds an item by exact ID', () => {
    expect(names(searchItems(index, '5', 'all'))).toEqual(['Bucket of sand']);
  });

  it('returns nothing for an empty query and respects the limit', () => {
    expect(searchItems(index, '   ', 'all')).toEqual([]);
    expect(searchItems(index, 'a', 'all', 2)).toHaveLength(2);
  });
});
