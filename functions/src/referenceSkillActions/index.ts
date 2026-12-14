import { buildUserAgent, createSkillCalcClient } from '@runedex/providers';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { APP_NAME, APP_VERSION, PROVIDER_CONTACT, REGION } from '../config';
import { syncSkillActions } from './sync';

/**
 * Daily refresh of skill calculator data from the OSRS Wiki: one bulk API request per day
 * (SPEC §6: reference data TTL 24 hours). Runs after the item refresh.
 */
export const refreshReferenceSkillActions = onSchedule(
  {
    schedule: 'every day 04:15',
    timeZone: 'Europe/London',
    region: REGION,
    timeoutSeconds: 120,
    memory: '512MiB',
    maxInstances: 1,
    concurrency: 1,
    retryCount: 2,
  },
  async () => {
    const result = await syncSkillActions({
      db: getFirestore(),
      client: createSkillCalcClient({
        userAgent: buildUserAgent({
          appName: APP_NAME,
          appVersion: APP_VERSION,
          contact: PROVIDER_CONTACT.value(),
        }),
      }),
      now: () => new Date(),
    });
    logger.info('refreshReferenceSkillActions complete', { ...result });
  },
);
