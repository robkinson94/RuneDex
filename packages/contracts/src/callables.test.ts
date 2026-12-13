import { describe, expect, it } from 'vitest';
import { importHiscoresRequestSchema } from './callables';

describe('importHiscoresRequestSchema', () => {
  it('defaults the account type to normal', () => {
    expect(importHiscoresRequestSchema.parse({ rsn: 'Zezima' })).toEqual({
      rsn: 'Zezima',
      accountType: 'normal',
    });
  });

  it('accepts a character id for refreshes', () => {
    const parsed = importHiscoresRequestSchema.parse({
      rsn: 'Zezima',
      accountType: 'ironman',
      characterId: 'c1',
    });
    expect(parsed.characterId).toBe('c1');
  });

  it('rejects unknown fields so clients cannot smuggle data', () => {
    expect(importHiscoresRequestSchema.safeParse({ rsn: 'Zezima', premium: true }).success).toBe(
      false,
    );
  });

  it('rejects an invalid account type', () => {
    expect(
      importHiscoresRequestSchema.safeParse({ rsn: 'Zezima', accountType: 'pro' }).success,
    ).toBe(false);
  });
});
