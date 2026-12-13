import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import {
  acceptanceReports,
  annualReports,
  day,
  keyId,
  readPublicationAcceptance,
  recoveryCatalogId,
  sha,
} from '../../src/tooling/recovery-publication-approval.ts';
import { loadRecoveryCatalog, openRecoveryPoint } from '../../src/tooling/recovery-complete-catalog.ts';

export const signed = (body, key) =>
  JSON.stringify({
    body,
    signature: sign(null, Buffer.from(JSON.stringify(body)), key).toString('base64url'),
  }) + '\n';
export function acceptedSample(businessId, override = {}) {
  const authority = generateKeyPairSync('ed25519'),
    software = generateKeyPairSync('ed25519'),
    publisher = generateKeyPairSync('ed25519');
  const now = Date.now(),
    stamp = (days) => new Date(now + day * days).toISOString();
  const edition = {
    businessId,
    referenceDirectoryId: randomUUID(),
    scope: 'complete',
    timeZone: 'America/Indiana/Indianapolis',
    sourceSchemaVersion: 178,
    migrationRegistrySha256: sha('local registry'),
    appReleaseId: '7'.repeat(40),
    applicationImageDigest: 'sha256:' + sha('application'),
    workerImageDigest: 'sha256:' + sha('worker'),
    recipientSha256: sha('test'),
    publisherKeySha256: keyId(publisher.publicKey),
    softwareKeySha256: keyId(software.publicKey),
    vaultSha256: sha('test vault'),
    sourceStoresSha256: sha('test source'),
    configurationSha256: sha('test recipe'),
    ...override,
  };
  const body = {
    profile: 'crest.operational-recovery-acceptance.v1',
    edition,
    issuedAt: stamp(-1),
    expiresAt: stamp(35),
    drillAt: stamp(-2),
    annualDrillAt: stamp(-90),
    reports: Object.fromEntries(acceptanceReports.map((k) => [k, sha('synthetic ' + k)])),
    annual: Object.fromEntries(annualReports.map((k) => [k, sha('synthetic ' + k)])),
    capacityBytes: 1024 * 1024 * 1024,
    runBudgetBytes: 128 * 1024 * 1024,
  };
  const approval = readPublicationAcceptance(
    signed(body, authority.privateKey),
    authority.publicKey,
    edition,
  );
  return { authority, publisher, software, approval, edition, body, catalogId: recoveryCatalogId(edition) };
}
export function sampleCatalog(vault, sample, signal, anchors = []) {
  return loadRecoveryCatalog(
    vault.reader,
    {
      catalogId: sample.catalogId,
      verificationKey: sample.publisher.publicKey,
      timeZone: sample.edition.timeZone,
      anchors,
    },
    signal,
  );
}
export async function signedSamplePoint(vault, sample, signal, pointId = randomUUID()) {
  const { approval, publisher, catalogId, edition } = sample;
  const times = new Date().getTime();
  const date = (ms) => new Date(times + ms).toISOString();
  const retainUntil = date(39 * day);
  const items = [
    'manifest',
    'database',
    'roles',
    'manifest',
    'configuration',
    'application',
    'original',
    'quarantine',
  ].map((kind, i) => {
    const key = 'recovery/' + pointId + '/artifacts/' + randomUUID() + '.age';
    const body = Buffer.from('age-encryption.org/v1\nfictional metadata ' + i);
    const version = randomUUID();
    vault.retained.set(key, { body, version, retainUntil });
    return {
      kind,
      tag: i >= 6 ? sha('tag-' + i) : null,
      artifact: { key, versionId: version, sha256: sha(body), byteSize: body.length, retainUntil },
    };
  });
  const source = JSON.stringify({ profile: 'crest.recovery-dependencies.v1', pointId, items }) + '\n';
  const dependencies = await vault.write(
    'recovery/' + pointId + '/dependencies.json',
    source,
    retainUntil,
    signal,
  );
  const point = {
    profile: 'crest.complete-recovery-point.v1',
    pointId,
    catalogId,
    publisherKeySha256: edition.publisherKeySha256,
    recipientSha256: edition.recipientSha256,
    editionSha256: sha(JSON.stringify(edition)),
    snapshotId: '0000000A-0000000B-1',
    snapshotAt: date(-3600000),
    completedAt: date(-2000),
    retainUntil,
    previous: null,
    objects: 1,
    quarantined: 1,
    artifacts: items.length,
    approvalSha256: sha(JSON.stringify(approval)),
    drillAt: approval.drillAt,
    drillReportSha256: approval.reports.completeRestore,
    manifest: items[0].artifact,
    manifestPlaintext: { byteSize: 64, sha256: sha('sample') },
    dependencies,
  };
  const marker = signed(point, publisher.privateKey);
  const receipt = await vault.write('recovery/' + pointId + '/complete.json', marker, retainUntil, signal);
  const catalog = await sampleCatalog(vault, sample, signal);
  const selected = await openRecoveryPoint(vault.reader, catalog, pointId, signal);
  return { pointId, catalog, point, items, source, marker, selected, receipt, startedAt: date(-3601000) };
}
