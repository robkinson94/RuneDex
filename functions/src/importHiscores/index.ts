import { buildUserAgent, createHiscoresClient, type HiscoresClient } from '@runedex/providers';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
  APP_NAME,
  APP_VERSION,
  ENFORCE_APP_CHECK,
  FREE_CHARACTER_LIMIT,
  IMPORT_HISCORES_RATE_LIMIT,
  PROVIDER_CONTACT,
  REGION,
} from '../config';
import { runeDexError } from '../errors';
import { handleImportHiscores } from './handler';

// Created on first use (params are only readable at runtime) and reused across invocations
// on the same instance, so the in-memory cache and circuit breaker persist between calls.
let hiscoresClient: HiscoresClient | null = null;

function getHiscoresClient(): HiscoresClient {
  hiscoresClient ??= createHiscoresClient({
    userAgent: buildUserAgent({
      appName: APP_NAME,
      appVersion: APP_VERSION,
      contact: PROVIDER_CONTACT.value(),
    }),
  });
  return hiscoresClient;
}

export const importHiscores = onCall(
  {
    region: REGION,
    enforceAppCheck: ENFORCE_APP_CHECK,
    timeoutSeconds: 20,
    maxInstances: 5,
    concurrency: 40,
    memory: '256MiB',
  },
  async (request) => {
    const uid = request.auth?.uid;
    try {
      const result = await handleImportHiscores(
        {
          db: getFirestore(),
          hiscores: getHiscoresClient(),
          now: () => new Date(),
          characterLimit: FREE_CHARACTER_LIMIT,
          rateLimit: IMPORT_HISCORES_RATE_LIMIT,
        },
        uid,
        request.data,
      );
      // No RSN or player data in logs.
      logger.info('importHiscores ok', {
        uid,
        characterId: result.characterId,
        cached: result.cached,
      });
      return result;
    } catch (error) {
      if (error instanceof HttpsError) {
        logger.warn('importHiscores rejected', { uid, code: error.code });
        throw error;
      }
      logger.error('importHiscores failed', { uid, error });
      throw runeDexError('INTERNAL', 'Something went wrong');
    }
  },
);
