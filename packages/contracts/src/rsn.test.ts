import { describe, expect, it } from 'vitest';
import { normaliseRsn, rsnSchema } from './rsn';

describe('rsnSchema', () => {
  it.each(['a', 'Zezima', 'Iron Man 99', 'snake_case', 'with-hyphen', '123456789012'])(
    'accepts %s',
    (value) => {
      expect(rsnSchema.safeParse(value).success).toBe(true);
    },
  );

  it('trims surrounding whitespace', () => {
    expect(rsnSchema.parse('  Zezima ')).toBe('Zezima');
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['13 characters', '1234567890123'],
    ['punctuation', 'name!'],
    ['accented letters', 'Zézima'],
  ])('rejects %s', (_label, value) => {
    expect(rsnSchema.safeParse(value).success).toBe(false);
  });
});

describe('normaliseRsn', () => {
  it('treats case, underscores and repeated spaces as equivalent', () => {
    expect(normaliseRsn('Iron_Man  99')).toBe(normaliseRsn(' iron man 99'));
  });

  it('keeps hyphens distinct (unverified equivalence)', () => {
    expect(normaliseRsn('a-b')).not.toBe(normaliseRsn('a b'));
  });
});
