import { formatDistance } from 'date-fns';

export interface Freshness {
  /** e.g. "Updated 5 minutes ago". */
  label: string;
  isStale: boolean;
}

export function describeFreshness(
  observedAtIso: string,
  now: Date,
  staleAfterMs: number,
): Freshness {
  // Server timestamps can be slightly ahead of the device clock; never describe data as future.
  const observedAt = new Date(Math.min(new Date(observedAtIso).getTime(), now.getTime()));
  return {
    label: `Updated ${formatDistance(observedAt, now, { addSuffix: true })}`,
    isStale: now.getTime() - observedAt.getTime() > staleAfterMs,
  };
}
