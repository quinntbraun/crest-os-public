// This module belongs only to the isolated recovery tools. The scheduler can
// sign a point. It cannot sign its own installation, key or restore acceptance.
import { createHash, KeyObject, verify } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { parseRecoveryJson } from './recovery-json.ts';

export const day = 86400000;
export class PublicationError extends Error {
  constructor() {
    super('RECOVERY_PUBLICATION_REVIEW_REQUIRED');
    this.name = 'PublicationError';
  }
}
export function ensure(value: unknown): asserts value {
  if (!value) throw new PublicationError();
}
export const sha = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex');
export function fields(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  ensure(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === keys.length &&
      keys.every((key) => Object.hasOwn(value, key)),
  );
}
export function digest(value: unknown): asserts value is string {
  ensure(typeof value === 'string' && /^[a-f0-9]{64}$/.test(value));
}
export function uuid(value: unknown): asserts value is string {
  ensure(
    typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value),
  );
}
export function natural(
  value: unknown,
  minimum = 0,
  maximum = Number.MAX_SAFE_INTEGER,
): asserts value is number {
  ensure(typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum);
}
export function time(value: unknown): number {
  ensure(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value));
  const n = Date.parse(value);
  ensure(Number.isSafeInteger(n) && n > 0 && new Date(n).toISOString() === value);
  return n;
}
export function keyId(key: KeyObject) {
  ensure(key instanceof KeyObject && key.type === 'public' && key.asymmetricKeyType === 'ed25519');
  return sha(key.export({ format: 'der', type: 'spki' }));
}
export function verifySignedBody(text: string, profile: string, key: KeyObject): unknown {
  keyId(key);
  const envelope = parseRecoveryJson(text, 65536);
  fields(envelope, ['body', 'signature']);
  const { body, signature } = envelope;
  ensure(typeof signature === 'string' && /^[A-Za-z0-9_-]{86}$/.test(signature));
  const bytes = Buffer.from(signature, 'base64url');
  ensure(bytes.length === 64 && bytes.toString('base64url') === signature);
  ensure(body && typeof body === 'object' && 'profile' in body && body.profile === profile);
  ensure(verify(null, Buffer.from(JSON.stringify(body)), key, bytes));
  return body;
}

export type RecoveryEdition = Readonly<{
  businessId: string;
  referenceDirectoryId: string;
  scope: 'scheduling' | 'complete';
  timeZone: string;
  sourceSchemaVersion: number;
  migrationRegistrySha256: string;
  appReleaseId: string;
  applicationImageDigest: string;
  workerImageDigest: string;
  recipientSha256: string;
  publisherKeySha256: string;
  softwareKeySha256: string;
  vaultSha256: string;
  sourceStoresSha256: string;
  configurationSha256: string;
}>;
export const acceptanceReports = [
  'independentHost',
  'configurationAndSecrets',
  'offlineKeyCustody',
  'providerReadAndLock',
  'deleteAndBypassRefused',
  'authoritySeparation',
  'monitorDelivery',
  'signedSoftware',
  'databaseAndOriginals',
  'businessReconciliation',
  'completeRestore',
  'capacity',
] as const;
export const annualReports = [
  'monthEndRestore',
  'emergencyKit',
  'neutralPostgres',
  'neutralObjectStorage',
] as const;
export type PublicationAcceptance = Readonly<{
  profile: 'crest.operational-recovery-acceptance.v1';
  edition: RecoveryEdition;
  issuedAt: string;
  expiresAt: string;
  drillAt: string;
  annualDrillAt: string;
  reports: Readonly<Record<(typeof acceptanceReports)[number], string>>;
  annual: Readonly<Record<(typeof annualReports)[number], string>>;
  capacityBytes: number;
  runBudgetBytes: number;
}>;
const valid = new WeakSet<object>();
export function requireAcceptance(acceptance: PublicationAcceptance, now = Date.now()) {
  ensure(
    valid.has(acceptance) &&
      Number.isSafeInteger(now) &&
      time(acceptance.issuedAt) <= now &&
      time(acceptance.expiresAt) > now,
  );
  ensure(time(acceptance.drillAt) + 90 * day > now && time(acceptance.annualDrillAt) + 365 * day > now);
  return acceptance;
}
export function readPublicationAcceptance(
  text: string,
  authority: KeyObject,
  expected: RecoveryEdition,
  now = Date.now(),
): PublicationAcceptance {
  const result = verifySignedBody(text, 'crest.operational-recovery-acceptance.v1', authority);
  fields(result, [
    'profile',
    'edition',
    'issuedAt',
    'expiresAt',
    'drillAt',
    'annualDrillAt',
    'reports',
    'annual',
    'capacityBytes',
    'runBudgetBytes',
  ]);
  const { edition, reports, annual } = result;
  fields(edition, [
    'businessId',
    'referenceDirectoryId',
    'scope',
    'timeZone',
    'sourceSchemaVersion',
    'migrationRegistrySha256',
    'appReleaseId',
    'applicationImageDigest',
    'workerImageDigest',
    'recipientSha256',
    'publisherKeySha256',
    'softwareKeySha256',
    'vaultSha256',
    'sourceStoresSha256',
    'configurationSha256',
  ]);
  ensure(isDeepStrictEqual(edition, expected));
  uuid(edition.businessId);
  uuid(edition.referenceDirectoryId);
  ensure(edition.scope === 'complete' || edition.scope === 'scheduling');
  ensure(
    typeof edition.timeZone === 'string' &&
      (edition.timeZone === 'UTC' ||
        /^[A-Za-z0-9_+-]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?$/.test(edition.timeZone)),
  );
  new Intl.DateTimeFormat('en', { timeZone: edition.timeZone }).format(now);
  natural(edition.sourceSchemaVersion, 178, 9999);
  ensure(typeof edition.appReleaseId === 'string' && /^[a-f0-9]{40}$/.test(edition.appReleaseId));
  for (const value of [edition.applicationImageDigest, edition.workerImageDigest])
    ensure(typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value));
  for (const name of [
    'migrationRegistrySha256',
    'recipientSha256',
    'publisherKeySha256',
    'softwareKeySha256',
    'vaultSha256',
    'sourceStoresSha256',
    'configurationSha256',
  ])
    digest(edition[name]);
  ensure(new Set([edition.publisherKeySha256, edition.softwareKeySha256, keyId(authority)]).size === 3);
  fields(reports, acceptanceReports);
  fields(annual, annualReports);
  for (const hash of [...Object.values(reports), ...Object.values(annual)]) digest(hash);
  natural(result.capacityBytes, 1);
  natural(result.runBudgetBytes, 1, result.capacityBytes);
  const issued = time(result.issuedAt);
  ensure(
    time(result.drillAt) <= issued &&
      time(result.annualDrillAt) <= issued &&
      time(result.expiresAt) <= issued + 90 * day,
  );
  valid.add(result);
  return requireAcceptance(result as PublicationAcceptance, now);
}
// Stable across upgrades. Never mix buckets, businesses, roles or recovery
// directories, even when the same verification key is supplied by mistake.
export function recoveryCatalogId(edition: RecoveryEdition) {
  return sha(
    JSON.stringify([
      'crest.catalog.v1',
      edition.businessId,
      edition.referenceDirectoryId,
      edition.scope,
      edition.vaultSha256,
    ]),
  );
}
