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
  const observedAt = new Date(observedAtIso);
  return {
    label: `Updated ${formatDistance(observedAt, now, { addSuffix: true })}`,
    isStale: now.getTime() - observedAt.getTime() > staleAfterMs,
  };
}
