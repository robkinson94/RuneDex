import { describe, expect, it } from 'vitest';
import { buildUserAgent } from './userAgent';

describe('buildUserAgent', () => {
  it('includes app, version and contact', () => {
    expect(
      buildUserAgent({ appName: 'RuneDex', appVersion: '0.1.0', contact: ' dev@example.com ' }),
    ).toBe('RuneDex/0.1.0 (dev@example.com)');
  });

  it('refuses to build a User-Agent without contact details', () => {
    expect(() =>
      buildUserAgent({ appName: 'RuneDex', appVersion: '0.1.0', contact: '  ' }),
    ).toThrow();
  });
});
