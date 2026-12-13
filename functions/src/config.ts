/** All functions run in London (SPEC §4). */
export const REGION = 'europe-west2';

/**
 * Conservative defaults applied to every function. Individual functions override these
 * explicitly as they are added (SPEC §10: timeout, concurrency and max instances set per function).
 */
export const DEFAULT_TIMEOUT_SECONDS = 30;
export const DEFAULT_MAX_INSTANCES = 5;
export const DEFAULT_CONCURRENCY = 40;
