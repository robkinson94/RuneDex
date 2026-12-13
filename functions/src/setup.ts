import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';
import {
  DEFAULT_CONCURRENCY,
  DEFAULT_MAX_INSTANCES,
  DEFAULT_TIMEOUT_SECONDS,
  REGION,
} from './config';

// Side-effect module: must be the first import in index.ts. ES module imports are evaluated
// before the importing module's body, so global options set in index.ts itself would run after
// the functions were already defined (and they would fall back to us-central1).
initializeApp();

setGlobalOptions({
  region: REGION,
  timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
  maxInstances: DEFAULT_MAX_INSTANCES,
  concurrency: DEFAULT_CONCURRENCY,
});
