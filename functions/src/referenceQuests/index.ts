import { buildUserAgent, createQuestClient } from '@runedex/providers';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { APP_NAME, APP_VERSION, PROVIDER_CONTACT, REGION } from '../config';
import { syncQuests } from './sync';

/**
 * Daily refresh of quest data from the OSRS Wiki: three API requests per day (both quest list
 * pages and the quest requirements Bucket; SPEC §6 reference data TTL 24 hours).
 */
export const refreshReferenceQuests = onSchedule(
  {
    schedule: 'every day 04:30',
    timeZone: 'Europe/London',
    region: REGION,
    timeoutSeconds: 120,
    memory: '512MiB',
    maxInstances: 1,
    concurrency: 1,
    retryCount: 2,
  },
  async () => {
    const result = await syncQuests({
      db: getFirestore(),
      client: createQuestClient({
        userAgent: buildUserAgent({
          appName: APP_NAME,
          appVersion: APP_VERSION,
          contact: PROVIDER_CONTACT.value(),
        }),
      }),
      now: () => new Date(),
    });
    logger.info('refreshReferenceQuests complete', { ...result });
  },
);
