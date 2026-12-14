import { describe, expect, it } from 'vitest';
import { LuaParseError, parseLuaDataModule } from './luaTable';

describe('parseLuaDataModule', () => {
  it('reads lists of records with strings, numbers, booleans and nested tables', () => {
    const source = `
      -- Synthetic data module
      return {
        {
          name = 'Synthetic log',
          level = 15, xp = 37.5,
          members = "No",
          flag = true,
          materials = {
            { name = 'Synthetic seed', quantity = 1 },
          },
        }, {
          name = 'It\\'s synthetic', level = 1, xp = 1e1, other = nil;
        },
      }
    `;
    expect(parseLuaDataModule(source)).toEqual([
      {
        name: 'Synthetic log',
        level: 15,
        xp: 37.5,
        members: 'No',
        flag: true,
        materials: [{ name: 'Synthetic seed', quantity: 1 }],
      },
      { name: "It's synthetic", level: 1, xp: 10, other: null },
    ]);
  });

  it('skips line and block comments, including ones with extra dashes', () => {
    expect(parseLuaDataModule('return { --- note\n 1, --[[ block ]] 2 }')).toEqual([1, 2]);
  });

  it('evaluates arithmetic on number literals only', () => {
    expect(parseLuaDataModule('return { q = (2/16 / 45), r = -3 + 2 * 4, s = -(1) }')).toEqual({
      q: 2 / 16 / 45,
      r: 5,
      s: -1,
    });
  });

  it.each([
    ['no return', '{ 1 }'],
    ['a variable', 'return { xp = base }'],
    ['a function call', "return { xp = tonumber('5') }"],
    ['concatenation', "return { name = 'a' .. 'b' }"],
    ['a local', 'local x = 1 return { x }'],
    ['trailing content', 'return { 1 } return { 2 }'],
    ['an unterminated string', "return { 'abc }"],
    ['a duplicate key', 'return { a = 1, a = 2 }'],
    ['mixed list and named entries', 'return { 1, a = 2 }'],
    ['division by zero', 'return { a = 1 / 0 }'],
  ])('rejects %s', (_label, source) => {
    expect(() => parseLuaDataModule(source)).toThrow(LuaParseError);
  });
});
