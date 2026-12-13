import { describe, expect, it } from 'vitest';
import * as functions from './index';
import { REGION } from './config';

interface EndpointLike {
  __endpoint?: { region?: unknown; platform?: unknown };
}

// Regression: functions once fell back to us-central1 because global options were applied
// after the function definitions were evaluated.
describe('exported functions', () => {
  it.each(Object.entries(functions))('%s runs in europe-west2 on v2', (_name, fn) => {
    const endpoint = (fn as EndpointLike).__endpoint;
    expect(endpoint?.region).toEqual([REGION]);
    expect(endpoint?.platform).toBe('gcfv2');
  });
});
