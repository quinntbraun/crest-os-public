import { volumeCounts, isVolumeEdition, type VolumeEdition } from './volume-edition.ts';
import {
  exactCustomerObject as exact,
  customerUuid,
  customerInstant,
} from '../customer/customer-contract.ts';
import type { PortableVolume } from './portability-zip.ts';

export const volumeMemberPattern = /^[a-z][a-z0-9_-]{0,125}(?:\.[a-z0-9_-]{1,32}){1,3}$/;
export type VolumeManifest = Readonly<{
  schemaVersion: 1;
  profile: 'crest.portable-volumes.v1';
  sourceSchemaVersion: VolumeEdition;
  businessId: string;
  snapshotToken: string;
  observedAt: string;
  exportJobId: string;
  generationId: string;
  appReleaseId: string;
  basis: 'all_business_history';
  currency: 'USD';
  timezone: string;
  validation: 'entry_and_account_controls' | 'entry_account_and_history_replay';
  sourceCount: number;
  recordCount: number;
  identityRecords: number;
  sessionRecords: number;
  providerRecords: number;
  entries: string;
  lines: string;
  debitCents: string;
  creditCents: string;
  availableOriginals: number;
  pendingOriginals: number;
  dictionarySha256: string;
  inventorySha256: string;
  volumes: readonly PortableVolume[];
  originalBytesIncluded: false;
  completePortableExport: false;
  completeBackup: false;
}>;
const fields = [
  'schemaVersion',
  'profile',
  'sourceSchemaVersion',
  'businessId',
  'observedAt',
  'snapshotToken',
  'exportJobId',
  'generationId',
  'appReleaseId',
  'basis',
  'currency',
  'timezone',
  'validation',
  'sourceCount',
  'recordCount',
  'identityRecords',
  'sessionRecords',
  'providerRecords',
  'entries',
  'lines',
  'debitCents',
  'creditCents',
  'availableOriginals',
  'pendingOriginals',
  'dictionarySha256',
  'inventorySha256',
  'volumes',
  'originalBytesIncluded',
  'completePortableExport',
  'completeBackup',
];
function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_VOLUME_MANIFEST_REQUIRED');
}
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function parseVolumeManifest(bytes: Uint8Array): VolumeManifest {
  check(bytes.length >= 1 && bytes.length <= 8388608);
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes),
    value: unknown = JSON.parse(text);
  check(exact(value, fields) && JSON.stringify(value) + '\n' === text);
  check(
    value.schemaVersion === 1 &&
      isVolumeEdition(value.sourceSchemaVersion) &&
      value.profile === 'crest.portable-volumes.v1' &&
      value.basis === 'all_business_history',
  );
  check(
    customerUuid(value.businessId) &&
      customerUuid(value.exportJobId) &&
      customerUuid(value.generationId) &&
      customerInstant(value.observedAt),
  );
  check(
    typeof value.appReleaseId === 'string' &&
      /^[a-f0-9]{40}$/.test(value.appReleaseId) &&
      hash(value.snapshotToken) &&
      hash(value.inventorySha256) &&
      hash(value.dictionarySha256),
  );
  check(
    value.currency === 'USD' &&
      typeof value.timezone === 'string' &&
      value.timezone.length > 0 &&
      value.timezone.length <= 255,
  );
  check(
    value.validation === 'entry_and_account_controls' ||
      value.validation === 'entry_account_and_history_replay',
  );
  check(
    value.completeBackup === false &&
      value.completePortableExport === false &&
      value.originalBytesIncluded === false &&
      value.sourceCount === volumeCounts[value.sourceSchemaVersion],
  );
  for (const key of [
    'recordCount',
    'identityRecords',
    'sessionRecords',
    'providerRecords',
    'availableOriginals',
    'pendingOriginals',
  ])
    check(integer(value[key], 0, Number.MAX_SAFE_INTEGER));
  for (const amount of [value.entries, value.lines, value.debitCents, value.creditCents])
    check(typeof amount === 'string' && /^(0|[1-9][0-9]{0,31})$/.test(amount));
  check(value.debitCents === value.creditCents);
  check(Array.isArray(value.volumes) && value.volumes.length >= 2 && value.volumes.length <= 1023);
  const seen = new Set<string>();
  for (const [i, volume] of value.volumes.entries()) {
    check(
      exact(volume, ['fileName', 'bytes', 'sha256', 'members']) &&
        volume.fileName === 'crest_' + String(i + 1).padStart(4, '0') + '.zip' &&
        integer(volume.bytes, 1, 8388608) &&
        hash(volume.sha256),
    );
    check(Array.isArray(volume.members) && volume.members.length >= 1 && volume.members.length <= 1536);
    let total = 0;
    for (const member of volume.members) {
      check(
        exact(member, ['name', 'bytes', 'sha256']) &&
          typeof member.name === 'string' &&
          volumeMemberPattern.test(member.name) &&
          !seen.has(member.name),
      );
      check(integer(member.bytes, 1, 33554432) && hash(member.sha256));
      seen.add(member.name);
      total += member.bytes;
      check(total <= 67108864 && seen.size <= 30000);
      if (member.name === 'source_dictionary.json') check(member.sha256 === value.dictionarySha256);
      if (member.name === 'attachment_inventory.json')
        check(
          member.sha256 === value.inventorySha256 &&
            i === value.volumes.length - 1 &&
            volume.members.length === 1,
        );
      Object.freeze(member);
    }
    Object.freeze(volume.members);
    Object.freeze(volume);
  }
  for (const name of [
    'source_dictionary.json',
    'readme.txt',
    'controls.xlsx',
    'account_controls.json',
    'attachment_inventory.json',
  ])
    check(seen.has(name));
  Object.freeze(value.volumes);
  return Object.freeze(value) as VolumeManifest;
}
