import type { CharacterState } from '@runedex/contracts';
import { describeConnection } from '@/utils/connection';

const base: CharacterState = {
  source: 'runelite',
  observedAt: '2026-12-14T00:00:00.000Z',
  overall: { rank: null, level: null, xp: null },
  skills: {},
  inventory: [],
  equipment: [],
  connectionStatus: 'online',
  lastHeartbeatAt: '2026-12-14T00:00:00.000Z',
  session: null,
};
const at = (seconds: number) => new Date(Date.parse('2026-12-14T00:00:00.000Z') + seconds * 1000);

describe('describeConnection', () => {
  it('is online while heartbeats are recent', () => {
    expect(describeConnection(base, at(90))).toBe('online');
  });

  it('becomes stale after two minutes without contact', () => {
    expect(describeConnection(base, at(121))).toBe('stale');
  });

  it('reports offline after logout regardless of age', () => {
    expect(describeConnection({ ...base, connectionStatus: 'offline' }, at(5))).toBe('offline');
  });

  it('does not apply to Hiscores data', () => {
    expect(
      describeConnection({ ...base, source: 'hiscores', lastHeartbeatAt: null }, at(5)),
    ).toBeNull();
  });
});
