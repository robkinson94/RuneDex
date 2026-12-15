import { describe, expect, it } from 'vitest';
import { normalisePairingCode, pairingCodeSchema, redeemPairingCodeRequestSchema } from './pairing';
import { telemetryEnvelopeSchema } from './telemetry';

const base = {
  schemaVersion: 1,
  eventId: '6f1c2b8e-3a4d-4c5e-9f60-718293a4b5c6',
  installationId: 'synthetic-install-1',
  accountHash: '9007199254740993',
  sequence: 1_765_000_000_000,
  observedAt: '2026-12-14T00:00:00.000Z',
};

describe('telemetryEnvelopeSchema', () => {
  it('accepts a snapshot', () => {
    const result = telemetryEnvelopeSchema.safeParse({
      ...base,
      kind: 'snapshot',
      payload: {
        rsn: 'Synth Hero',
        inventory: [{ slot: 0, itemId: 995, quantity: 100_000 }],
        equipment: [{ slot: 3, itemId: 1333, quantity: 1 }],
        skills: { attack: { level: 60, xp: 273_742 } },
      },
    });
    expect(result.success).toBe(true);
  });

  it('accepts heartbeat and logout with empty payloads', () => {
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'heartbeat', payload: {} }).success,
    ).toBe(true);
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'logout', payload: {} }).success,
    ).toBe(true);
  });

  it('rejects the account hash as a number (precision loss)', () => {
    expect(
      telemetryEnvelopeSchema.safeParse({
        ...base,
        accountHash: 123,
        kind: 'heartbeat',
        payload: {},
      }).success,
    ).toBe(false);
  });

  it('rejects the logged-out account hash', () => {
    expect(
      telemetryEnvelopeSchema.safeParse({
        ...base,
        accountHash: '-1',
        kind: 'heartbeat',
        payload: {},
      }).success,
    ).toBe(false);
  });

  it.each([
    ['slot beyond the inventory', [{ slot: 28, itemId: 1, quantity: 1 }]],
    [
      'duplicate slots',
      [
        { slot: 0, itemId: 1, quantity: 1 },
        { slot: 0, itemId: 2, quantity: 1 },
      ],
    ],
    ['zero quantity', [{ slot: 0, itemId: 1, quantity: 0 }]],
    ['negative item id', [{ slot: 0, itemId: -1, quantity: 1 }]],
  ])('rejects inventory with %s', (_label, slots) => {
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'inventory', payload: { slots } }).success,
    ).toBe(false);
  });

  it('rejects unknown fields so the plugin cannot send unapproved data', () => {
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'heartbeat', payload: {}, chat: 'hello' })
        .success,
    ).toBe(false);
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'heartbeat', payload: { x: 1, y: 2 } })
        .success,
    ).toBe(false);
  });

  it('rejects unknown kinds', () => {
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'location', payload: {} }).success,
    ).toBe(false);
  });
});

describe('pairing codes', () => {
  it('normalises case, spaces and hyphens', () => {
    expect(normalisePairingCode(' ab2c-d3ef ')).toBe('AB2CD3EF');
    expect(pairingCodeSchema.parse('ab2c-d3ef')).toBe('AB2CD3EF');
  });

  it.each(['AB2CD3E', 'AB2CD3EF9', 'AB2CD3E0', 'AB2CD3EI'])('rejects %s', (code) => {
    expect(pairingCodeSchema.safeParse(code).success).toBe(false);
  });

  it('requires explicit consent fields when redeeming', () => {
    expect(
      redeemPairingCodeRequestSchema.safeParse({
        code: 'AB2CD3EF',
        installationId: 'synthetic-install-1',
        pluginVersion: '0.1.0',
        consent: { inventory: true },
      }).success,
    ).toBe(false);
  });
});

describe('item slot names', () => {
  it('accepts an optional client-provided name and trims it', () => {
    const result = telemetryEnvelopeSchema.safeParse({
      ...base,
      kind: 'inventory',
      payload: { slots: [{ slot: 0, itemId: 995, quantity: 10, name: ' Coins ' }] },
    });
    expect(result.success).toBe(true);
    if (result.success && result.data.kind === 'inventory') {
      expect(result.data.payload.slots[0]?.name).toBe('Coins');
    }
  });

  it('rejects empty or overlong names', () => {
    for (const name of ['', '   ', 'x'.repeat(101)]) {
      expect(
        telemetryEnvelopeSchema.safeParse({
          ...base,
          kind: 'inventory',
          payload: { slots: [{ slot: 0, itemId: 995, quantity: 10, name }] },
        }).success,
      ).toBe(false);
    }
  });
});

describe('quest telemetry', () => {
  it('accepts quest states by RuneLite name and rejects duplicates or unknown states', () => {
    const quests = [
      { name: 'Synthetic Quest', state: 'finished' },
      { name: 'Synthetic Sequel', state: 'inProgress' },
    ];
    expect(
      telemetryEnvelopeSchema.safeParse({ ...base, kind: 'quests', payload: { quests } }).success,
    ).toBe(true);
    expect(
      telemetryEnvelopeSchema.safeParse({
        ...base,
        kind: 'quests',
        payload: { quests: [...quests, { name: 'Synthetic Quest', state: 'notStarted' }] },
      }).success,
    ).toBe(false);
    expect(
      telemetryEnvelopeSchema.safeParse({
        ...base,
        kind: 'quests',
        payload: { quests: [{ name: 'Synthetic Quest', state: 'FINISHED' }] },
      }).success,
    ).toBe(false);
  });

  it('treats quest consent as not given when an older plugin omits it', () => {
    const request = redeemPairingCodeRequestSchema.parse({
      code: 'AB2CD3EF',
      installationId: 'synthetic-install-1',
      pluginVersion: '0.1.0',
      consent: { inventory: true, equipment: false, skills: true, bank: false },
    });
    expect(request.consent.quests).toBe(false);
  });
});
