import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { FIRESTORE_SCHEMA_VERSION } from '@runedex/contracts';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

/**
 * Fixed-window counter in the server-only `rateLimits` collection. Returns false when the
 * caller is over the limit. `expiresAt` lets a Firestore TTL policy clean old windows.
 */
export async function consumeRateLimit(
  db: Firestore,
  key: string,
  options: RateLimitOptions,
  now: Date,
): Promise<boolean> {
  const ref = db.collection('rateLimits').doc(key);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const windowStart = snapshot.get('windowStart') as Timestamp | undefined;
    const count = (snapshot.get('count') as number | undefined) ?? 0;
    const windowOpen = windowStart && now.getTime() - windowStart.toMillis() < options.windowMs;

    if (windowOpen && count >= options.limit) return false;

    const start = windowOpen ? windowStart : Timestamp.fromDate(now);
    transaction.set(ref, {
      windowStart: start,
      count: windowOpen ? count + 1 : 1,
      expiresAt: Timestamp.fromMillis(start.toMillis() + options.windowMs),
      schemaVersion: FIRESTORE_SCHEMA_VERSION,
    });
    return true;
  });
}
