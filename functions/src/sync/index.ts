import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import {
  ACCOUNT_KEY_HMAC_SECRET,
  CREATE_PAIRING_CODE_RATE_LIMIT,
  ENFORCE_APP_CHECK,
  REDEEM_PAIRING_CODE_RATE_LIMIT,
  REGION,
  TELEMETRY_RATE_LIMIT,
} from '../config';
import { SyncApiError, runeDexError } from '../errors';
import { sha256Hex } from './crypto';
import { handleIngestTelemetry } from './ingest';
import { handleCreatePairingCode, handleRedeemPairingCode, handleRevokeDevice } from './pairing';
import { handleConfirmReportedRsn } from './rsn';

const CALLABLE_OPTIONS = {
  region: REGION,
  enforceAppCheck: ENFORCE_APP_CHECK,
  timeoutSeconds: 10,
  maxInstances: 5,
  concurrency: 40,
  memory: '256MiB' as const,
};

function rethrowCallable(name: string, uid: string | undefined, error: unknown): never {
  if (error instanceof HttpsError) {
    logger.warn(`${name} rejected`, { uid, code: error.code });
    throw error;
  }
  logger.error(`${name} failed`, { uid, error });
  throw runeDexError('INTERNAL', 'Something went wrong');
}

/** App: create a single-use code to enter in the RuneLite plugin. */
export const createPairingCode = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  try {
    const result = await handleCreatePairingCode(
      { db: getFirestore(), now: () => new Date(), rateLimit: CREATE_PAIRING_CODE_RATE_LIMIT },
      uid,
      request.data,
    );
    logger.info('createPairingCode ok', { uid });
    return result;
  } catch (error) {
    rethrowCallable('createPairingCode', uid, error);
  }
});

/** App: revoke a paired RuneLite device. */
export const revokeDevice = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  try {
    const result = await handleRevokeDevice({ db: getFirestore() }, uid, request.data);
    logger.info('revokeDevice ok', { uid });
    return result;
  } catch (error) {
    rethrowCallable('revokeDevice', uid, error);
  }
});

/** App: accept the name RuneLite reported for a paired character. */
export const confirmReportedRsn = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = request.auth?.uid;
  try {
    const result = await handleConfirmReportedRsn(
      { db: getFirestore(), now: () => new Date() },
      uid,
      request.data,
    );
    // No RSN in logs.
    logger.info('confirmReportedRsn ok', { uid });
    return result;
  } catch (error) {
    rethrowCallable('confirmReportedRsn', uid, error);
  }
});

/**
 * Plugin-facing REST API (SPEC §8): POST /v1/pair and POST /v1/telemetry.
 * Public by necessity (the plugin has no Firebase identity); every route authenticates itself.
 */
export const syncApi = onRequest(
  {
    region: REGION,
    timeoutSeconds: 15,
    maxInstances: 5,
    concurrency: 40,
    memory: '256MiB',
    secrets: [ACCOUNT_KEY_HMAC_SECRET],
    invoker: 'public',
  },
  async (req, res) => {
    const db = getFirestore();
    try {
      if (req.method !== 'POST') throw new SyncApiError('INVALID_ARGUMENT', 'POST only');

      if (req.path === '/v1/pair') {
        // Rate limited per caller IP, stored only as a truncated hash.
        const clientKey = sha256Hex(req.ip ?? 'unknown').slice(0, 32);
        const result = await handleRedeemPairingCode(
          { db, now: () => new Date(), rateLimit: REDEEM_PAIRING_CODE_RATE_LIMIT, clientKey },
          req.body,
        );
        logger.info('pair ok', { deviceId: result.deviceId });
        res.status(200).json(result);
        return;
      }

      if (req.path === '/v1/telemetry') {
        const result = await handleIngestTelemetry(
          {
            db,
            now: () => new Date(),
            accountKeySecret: ACCOUNT_KEY_HMAC_SECRET.value(),
            rateLimit: TELEMETRY_RATE_LIMIT,
          },
          {
            authorization: req.get('authorization'),
            bodyBytes: req.rawBody?.length ?? 0,
            body: req.body,
          },
        );
        // No account hash, RSN or payload in logs.
        logger.info('telemetry', {
          uid: result.uid,
          deviceId: result.deviceId,
          kind: result.kind,
          status: result.status,
        });
        res.status(200).json({ status: result.status });
        return;
      }

      res.status(404).json({ error: { code: 'INVALID_ARGUMENT' } });
    } catch (error) {
      if (error instanceof SyncApiError) {
        logger.warn('syncApi rejected', { path: req.path, code: error.code });
        res.status(error.status).json({ error: { code: error.code } });
        return;
      }
      logger.error('syncApi failed', { path: req.path, error });
      res.status(500).json({ error: { code: 'INTERNAL' } });
    }
  },
);
