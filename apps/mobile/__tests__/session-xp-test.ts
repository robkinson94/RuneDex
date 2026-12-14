import type { CharacterState } from '@runedex/contracts';
import { itemName } from '@/features/character/itemNames';
import { sessionXp } from '@/utils/sessionXp';

const state = (overrides: Partial<CharacterState> = {}): CharacterState => ({
  source: 'runelite',
  observedAt: '2026-12-14T00:10:00.000Z',
  overall: { rank: null, level: null, xp: null },
  skills: {
    attack: { rank: null, level: 77, xp: 1_500_000 },
    hitpoints: { rank: null, level: 79, xp: 1_900_500 },
    strength: { rank: null, level: 80, xp: 2_000_000 },
  },
  inventory: [],
  equipment: [],
  connectionStatus: 'online',
  lastHeartbeatAt: '2026-12-14T00:10:00.000Z',
  session: {
    startedAt: '2026-12-14T00:00:00.000Z',
    startXp: { attack: 1_480_000, hitpoints: 1_893_834, strength: 2_000_000 },
  },
  ...overrides,
});

describe('sessionXp', () => {
  it('sums gains since the login snapshot, largest first, ignoring unchanged skills', () => {
    const result = sessionXp(state());
    expect(result?.totalGained).toBe(20_000 + 6_666);
    expect(result?.gains.map((gain) => gain.name)).toEqual(['Attack', 'Hitpoints']);
    expect(result?.bySkill).toEqual({ attack: 20_000, hitpoints: 6_666 });
  });

  it('is null without a session baseline (Hiscores data)', () => {
    expect(sessionXp(state({ session: null }))).toBeNull();
  });
});

describe('itemName', () => {
  const dex = new Map([
    [
      995,
      {
        id: 995,
        name: 'Dex coins',
        examine: '',
        members: false,
        value: 1,
        highAlch: null,
        lowAlch: null,
        buyLimit: null,
      },
    ],
  ]);

  it('prefers the name sent by the game client', () => {
    expect(itemName(dex, 995, 'Coins')).toBe('Coins');
  });

  it('falls back to Dex data, then the item ID', () => {
    expect(itemName(dex, 995)).toBe('Dex coins');
    expect(itemName(dex, 12954)).toBe('Item 12954');
  });
});
