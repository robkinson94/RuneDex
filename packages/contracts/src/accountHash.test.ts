import { describe, expect, it } from 'vitest';
import { accountHashSchema, javaLongStringSchema } from './accountHash';

describe('javaLongStringSchema', () => {
  it.each(['0', '1', '-1', '9223372036854775807', '-9223372036854775808', '123456789012345678'])(
    'accepts %s',
    (value) => {
      expect(javaLongStringSchema.safeParse(value).success).toBe(true);
    },
  );

  it.each([
    ['above Long.MAX_VALUE', '9223372036854775808'],
    ['below Long.MIN_VALUE', '-9223372036854775809'],
    ['leading zero', '0123'],
    ['negative zero', '-0'],
    ['plus sign', '+5'],
    ['decimal point', '1.0'],
    ['exponent', '1e5'],
    ['whitespace', ' 12'],
    ['empty', ''],
  ])('rejects %s', (_label, value) => {
    expect(javaLongStringSchema.safeParse(value).success).toBe(false);
  });

  it('rejects numbers, which lose precision beyond 2^53', () => {
    expect(javaLongStringSchema.safeParse(Number.MAX_SAFE_INTEGER + 2).success).toBe(false);
  });
});

describe('accountHashSchema', () => {
  it('rejects the logged-out sentinel', () => {
    expect(accountHashSchema.safeParse('-1').success).toBe(false);
  });

  it('preserves values beyond the safe integer range exactly', () => {
    const hash = '9007199254740993';
    expect(accountHashSchema.parse(hash)).toBe(hash);
  });
});
