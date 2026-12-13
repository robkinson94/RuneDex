import { setGlobalOptions } from 'firebase-functions/v2';
import {
  DEFAULT_CONCURRENCY,
  DEFAULT_MAX_INSTANCES,
  DEFAULT_TIMEOUT_SECONDS,
  REGION,
} from './config';

setGlobalOptions({
  region: REGION,
  timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
  maxInstances: DEFAULT_MAX_INSTANCES,
  concurrency: DEFAULT_CONCURRENCY,
});

// Functions are exported here as each vertical slice lands (SPEC §18 step 6: importHiscores).
