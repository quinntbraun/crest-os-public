// Synthetic tests only. An independent, fresh client reopens the signed
// point from versioned objects. No in-process selected capability crosses the
// restore-process boundary, and neither secret signing key is transferred.
import {isVolumeEdition} from '../../src/export/volume-edition.ts';
import assert from 'node:assert/strict';
import { createPublicKey, randomUUID } from 'node:crypto';
import { createCatalogReader, createMetadataWriter } from '../../src/tooling/recovery-publication-vault.ts';
import { loadRecoveryCatalog, openRecoveryPoint } from '../../src/tooling/recovery-complete-catalog.ts';
import { createRecoveryAudit } from '../../src/tooling/recovery-publication-audit.ts';
import { prepareRecoveryPublication, requestedProtection } from '../../src/tooling/recovery-publication.ts';
import { createRecoveryMonitorAttempt, signalVerifiedRecovery } from '../../src/tooling/recovery-monitor.ts';
import { keyId, sha } from '../../src/tooling/recovery-publication-approval.ts';
import { acceptedSample } from './recovery-publication-sample.mjs';
import { provisionAudit } from './recovery-publication-native.mjs';

const bucket = 'crest-test-vault';
export function publicationHold178(startedAt) {
  return requestedProtection(startedAt, 'America/Indiana/Indianapolis');
}
export async function publishFixture178({
  point,
  admin,
  configuration,
  distribution,
  recipient,
  software,
  client,
  vault,
  signal,
}) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert(isVolumeEdition(point.sourceSchemaVersion));
  assert.equal(distribution.imageKind, 'actual');
  const expectedSoftware = createPublicKey(software.publicRecovery.publicKey);
  const sample = acceptedSample(point.businessId, {
    referenceDirectoryId: configuration.target.referenceDirectoryId,
    appReleaseId: point.appReleaseId,
    sourceSchemaVersion: point.sourceSchemaVersion,
    migrationRegistrySha256: point.migrationRegistrySha256,
    recipientSha256: sha(recipient),
    softwareKeySha256: keyId(expectedSoftware),
    applicationImageDigest: distribution.manifest.containerImageId,
    workerImageDigest: distribution.fileWorker.manifest.workerImageId,
  });
  const reader = createCatalogReader(client, bucket);
  const { connections } = await provisionAudit({ client: admin, business: point.businessId });
  const audit = createRecoveryAudit(connections, sample.edition);
  const events = [];
  const bridge = await prepareRecoveryPublication(
    {
      approval: sample.approval,
      privateKey: sample.publisher.privateKey,
      pointId: point.pointId,
      startedAt: point.startedAt,
      reader,
      write: createMetadataWriter(client, bucket, reader),
      audit,
      verifyNew: vault.verify,
      async record(event) {
        events.push(event);
      },
    },
    signal,
  );
  const pings = [];
  const monitor = createRecoveryMonitorAttempt(
    'https://hc-ping.com/' + randomUUID(),
    { runId: point.pointId, startedAt: point.startedAt },
    async (url) => {
      pings.push(new URL(url).pathname);
      return new Response('OK', { status: 200 });
    },
  );
  await monitor.start(signal);
  return {
    retention: bridge.retainUntil,
    ports: {
      vault: bridge.budgeted(vault),
      protection: bridge.protection,
      beforeRelease: bridge.beforeRelease,
    },
    async confirm() {
      assert(bridge.markerAttempted());
      const success = await bridge.finish(signal);
      assert.deepEqual(events, ['dependency-intent', 'marker-intent', 'verified']);
      assert.equal(pings.length, 1);
      await signalVerifiedRecovery(monitor, success, signal);
      assert.equal(pings.length, 2);
      const anchors = await audit.anchors(signal);
      assert.equal(anchors.length, 1);
      return {
        catalogId: sample.catalogId,
        verificationKey: sample.publisher.publicKey.export({ type: 'spki', format: 'pem' }),
        timeZone: sample.edition.timeZone,
        anchors,
      };
    },
  };
}

export async function recoverSelection178(input, client) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert(isVolumeEdition(input.expected.sourceSchemaVersion));
  const { catalogId, verificationKey, timeZone, anchors } = input.verifiedCatalog;
  const reader = createCatalogReader(client, bucket);
  const signal = AbortSignal.timeout(30000);
  const catalog = await loadRecoveryCatalog(
    reader,
    { catalogId, verificationKey: createPublicKey(verificationKey), timeZone, anchors },
    signal,
  );
  const selected = await openRecoveryPoint(reader, catalog, input.expected.pointId, signal);
  assert.deepEqual(JSON.parse(selected.candidateSource), JSON.parse(input.candidateSource));
  return { selected, candidateSource: selected.candidateSource };
}
