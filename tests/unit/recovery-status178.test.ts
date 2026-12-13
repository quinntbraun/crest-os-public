import { describe, it, expect, vi, afterEach } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import { parseRecoveryStatus } from '../../src/operations/recovery-status-contract';
import { protectionSummary } from '../../src/client/recovery-view';
import { businessSettings } from '../../src/client/business-settings';
import type { Snapshot } from '../../src/client/business-settings';

const businessId = randomUUID(),
  binding = randomBytes(32).toString('base64url');
const now = Date.parse('2026-12-12T09:10:11.123Z'),
  stamp = (hours: number) => new Date(now - hours * 3600000).toISOString();
const current = {
  schemaVersion: 1,
  businessId,
  scope: 'complete',
  checkedAt: stamp(0),
  failedWeek: 0,
  unresolved: 0,
  lastAttempt: { state: 'success', finishedAt: stamp(1) },
  lastComplete: {
    snapshotAt: stamp(2),
    finishedAt: stamp(1),
    objects: '9007199254740993',
    daily: 30,
    monthly: 12,
    intraday: 21,
    drillAt: stamp(4),
  },
};
const snapshot: Snapshot = {
  binding,
  backupScope: 'complete',
  context: {
    businessId,
    schemaVersion: 1,
    legalName: 'Test',
    businessVersion: '1',
    writeState: 'paused',
    recoveryEpoch: null,
  },
};
const proof = { csrfToken: randomBytes(32).toString('base64url'), expiresAt: Date.now() + 60000 };
describe('Workspace recovery mirror', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it.each([
    [2, 'current'],
    [8, 'warning'],
    [12, 'critical'],
    [24, 'breach'],
  ] as const)('measures %s hours from protected content, never run completion', (hours, level) => {
    const result = protectionSummary(
      parseRecoveryStatus(
        { ...current, lastComplete: { ...current.lastComplete, snapshotAt: stamp(hours) } },
        businessId,
      ),
    );
    expect(result.level).toBe(level);
    expect(result.needsReview).toBe(hours >= 8);
  });
  it('reports an active incident even with a recent valid backup', () => {
    const status = parseRecoveryStatus(
      { ...current, unresolved: 1, lastAttempt: { state: 'uncertain', finishedAt: stamp(0) } },
      businessId,
    );
    expect(protectionSummary(status)).toMatchObject({
      level: 'current',
      needsReview: true,
      issue: 'A backup still needs verification.',
    });
  });
  it('never promotes missing data to a successful backup', () => {
    const result = parseRecoveryStatus({ ...current, lastAttempt: null, lastComplete: null }, businessId);
    expect(protectionSummary(result)).toMatchObject({ needsReview: true, age: null, level: 'unprotected' });
  });
  it.each([
    { businessId: randomUUID() },
    { schemaVersion: 2 },
    { lastAttempt: null },
    { lastComplete: null },
    { checkedAt: stamp(3) },
    { keyId: 'private' },
    { failedWeek: -1 },
    { unresolved: 0, lastAttempt: { state: 'uncertain', finishedAt: stamp(1) } },
    ...[
      { monthly: 16 },
      { daily: 36 },
      { intraday: 0.1 },
      { drillAt: stamp(0) },
      { finishedAt: stamp(0) },
      { objects: 2 },
      { objects: '9223372036854775808' },
      { manifest: 'private' },
    ].map((fields) => ({ lastComplete: { ...current.lastComplete, ...fields } })),
  ])('rejects malformed status %#', (fields) =>
    expect(() => parseRecoveryStatus({ ...current, ...fields }, businessId)).toThrow(),
  );
  it('requires session binding, exact scope, no duplicate JSON fields and no-store', async () => {
    const source = JSON.stringify(current);
    const response = (body = source, marker = binding, cache = 'no-store') =>
      new Response(body, {
        headers: {
          'content-type': 'application/json',
          'Cache-Control': cache,
          'X-Crest-Edit-Binding': marker,
        },
      });
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    const read = () => businessSettings.recovery(snapshot, proof, new AbortController().signal);
    for (const item of [
      response(source, 'mismatch'),
      response(source, binding, 'public'),
      response(source.replace('complete', 'scheduling')),
      response(source.replace('"daily":30', '"daily":0,"daily":30')),
    ]) {
      fetch.mockResolvedValueOnce(item);
      await expect(read()).rejects.toThrow();
    }
    fetch.mockResolvedValueOnce(response());
    await expect(read()).resolves.toEqual(current);
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/business/recovery-status',
      expect.objectContaining({
        body: '{}',
        cache: 'no-store',
        credentials: 'same-origin',
        redirect: 'error',
      }),
    );
  });
});
