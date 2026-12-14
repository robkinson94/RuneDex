import { describeFreshness } from '@/utils/freshness';

const DAY = 24 * 60 * 60 * 1000;

describe('describeFreshness', () => {
  const now = new Date('2026-12-13T12:00:00.000Z');

  it('labels recent data with a relative time and not stale', () => {
    expect(describeFreshness('2026-12-13T11:55:00.000Z', now, DAY)).toEqual({
      label: 'Updated 5 minutes ago',
      isStale: false,
    });
  });

  it('marks data older than the threshold as stale', () => {
    expect(describeFreshness('2026-12-11T12:00:00.000Z', now, DAY).isStale).toBe(true);
  });
});

describe('describeFreshness with clock skew', () => {
  it('treats timestamps slightly in the future as just now', () => {
    const now = new Date('2026-12-14T00:00:00.000Z');
    expect(describeFreshness('2026-12-14T00:00:03.000Z', now, 60_000)).toEqual({
      label: 'Updated less than a minute ago',
      isStale: false,
    });
  });
});
