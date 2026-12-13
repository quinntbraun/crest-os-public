import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { open, writeFile, readFile, mkdtemp } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { join, resolve } from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import pg from 'pg';
import { keyPair, recoveryCluster } from './recovery-drill.mjs';
import { createPinnedRecoveryReleaseAgeEncryption } from '../../src/tooling/recovery-database-capture.ts';
import { createRecoveryVault } from '../../src/tooling/recovery-vault.ts';
import { hashRecoveryReleaseFile } from '../../src/tooling/recovery-release-files.ts';
import { verifiedHostedInstall176Baseline } from '../../src/tooling/hosted-install176-baseline.ts';
import {
  retainHostedInstall176Baseline,
  verifiedRetainedHostedInstall176Baseline,
} from '../../src/tooling/hosted-install176-retention.ts';
import {
  createHostedInstallCustody,
  withHostedInstallReservation,
} from '../../src/tooling/hosted-install-custody.ts';

// Real age processes and real immutable-file vault checks. SDK calls stay in
// an explicit local retained-version protocol; no cloud or live database write.
export async function rehearseHostedInstall176Retention(
  { baselineProof, outputParent, afterRetained },
  signal,
) {
  assert.equal(process.env.CREST_ENV, 'test');
  const evidence = verifiedHostedInstall176Baseline(baselineProof),
    directory = await mkdtemp(join(resolve(outputParent), 'retention-rehearsal176-')),
    keys = await keyPair(directory),
    age = resolve('.local/tools/recovery/age/age' + (process.platform === 'win32' ? '.exe' : ''));
  const configuration = {
      region: 'us-east-005',
      endpoint: 'http://127.0.0.1:1',
      maxAttempts: 1,
      credentials: {
        accessKeyId: 'fictional-local-key-only',
        secretAccessKey: 'fictional-local-secret-only',
      },
    },
    writerClient = new S3Client(configuration),
    readerClient = new S3Client(configuration),
    objects = new Map(),
    calls = [];
  const read = async (command, label) => {
    const input = command.input;
    calls.push(label + ':' + command.constructor.name);
    if (command.constructor.name === 'ListObjectVersionsCommand')
      return {
        IsTruncated: false,
        Versions: [...objects]
          .filter(([key]) => key.startsWith(input.Prefix))
          .map(([Key, row]) => ({ Key, VersionId: row.versionId, Size: row.byteSize, IsLatest: true })),
      };
    const stored = objects.get(input.Key);
    assert(stored);
    assert.equal(input.VersionId, stored.versionId);
    if (command.constructor.name === 'GetObjectRetentionCommand')
      return { Retention: { Mode: 'COMPLIANCE', RetainUntilDate: stored.retainUntil } };
    assert.equal(command.constructor.name, 'GetObjectCommand');
    return {
      VersionId: stored.versionId,
      ContentLength: stored.byteSize,
      ContentType: stored.contentType,
      Body: createReadStream(stored.path),
    };
  };
  writerClient.send = async (command) => {
    if (command.constructor.name !== 'PutObjectCommand') return read(command, 'writer');
    const input = command.input;
    calls.push('writer:PutObjectCommand');
    assert.equal(input.ObjectLockMode, 'COMPLIANCE');
    assert(['application/octet-stream', 'application/json'].includes(input.ContentType));
    assert(!objects.has(input.Key));
    const path = join(
        directory,
        'stored-' + randomUUID() + (input.ContentType === 'application/json' ? '.json' : '.age'),
      ),
      file = await open(path, 'wx', 0o600),
      md5 = createHash('md5');
    let byteSize = 0;
    try {
      for await (const chunk of input.Body instanceof Uint8Array ? [input.Body] : input.Body) {
        signal.throwIfAborted();
        md5.update(chunk);
        byteSize += chunk.length;
        let offset = 0;
        while (offset < chunk.length) {
          const result = await file.write(chunk, offset, chunk.length - offset);
          assert(result.bytesWritten > 0);
          offset += result.bytesWritten;
        }
      }
      await file.sync();
    } finally {
      await file.close();
    }
    if (input.ContentLength !== undefined) assert.equal(byteSize, input.ContentLength);
    assert.equal(md5.digest('base64'), input.ContentMD5);
    const versionId = randomUUID();
    objects.set(input.Key, {
      path,
      byteSize,
      versionId,
      retainUntil: input.ObjectLockRetainUntilDate,
      contentType: input.ContentType,
    });
    return { VersionId: versionId };
  };
  readerClient.send = (command) => read(command, 'independent-reader');
  try {
    const encrypt = await createPinnedRecoveryReleaseAgeEncryption(age);
    const retained = await retainHostedInstall176Baseline(
        {
          baselineProof,
          recipient: keys.recipient,
          retainUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
        },
        {
          encrypt,
          writer: createRecoveryVault(writerClient, 'fictional-installer176'),
          reader: createRecoveryVault(readerClient, 'fictional-installer176'),
        },
        signal,
      ),
      record = retained.forOperator(),
      bound = verifiedRetainedHostedInstall176Baseline(retained);
    assert.equal(objects.size, 3);
    assert.equal(calls.filter((name) => name === 'writer:PutObjectCommand').length, 3);
    assert.equal(calls.filter((name) => name === 'independent-reader:GetObjectCommand').length, 3);
    assert.equal(calls.filter((name) => name === 'independent-reader:GetObjectRetentionCommand').length, 3);
    assert.equal(record.completeBackup, false);
    assert.equal(record.providerQualified, false);
    assert.equal(record.installationAuthorized, false);
    const baseline = JSON.parse(evidence.baselineManifest.toString('utf8')),
      restored = {};
    for (const name of ['source', 'application', 'history']) {
      const artifact = bound.baseline[name],
        stored = objects.get(artifact.key),
        destination = join(directory, name + (name === 'source' ? '.zip' : '.dump')),
        child = spawn(age, ['--decrypt', '--identity', keys.path], {
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
          signal,
        });
      let stderr = 0;
      child.stderr.on('data', (chunk) => {
        stderr += chunk.length;
      });
      const done = new Promise((ok, no) => {
        child.once('error', no);
        child.once('close', (code) =>
          code === 0 && stderr === 0 ? ok() : no(Error('SYNTHETIC_AGE_RESTORE_FAILED')),
        );
      });
      void done.catch(() => {});
      try {
        await Promise.all([
          pipeline(createReadStream(stored.path), child.stdin, { signal }),
          pipeline(child.stdout, createWriteStream(destination, { flags: 'wx', mode: 0o600 }), { signal }),
          done,
        ]);
      } finally {
        if (child.exitCode === null) child.kill('SIGKILL');
      }
      const expected = name === 'source' ? record.sourceEnvelope : baseline[name + 'Archive'];
      assert.deepEqual(await hashRecoveryReleaseFile(destination, signal), expected);
      restored[name] = { path: destination, ...expected };
    }
    const uploads = calls.filter((name) => name === 'writer:PutObjectCommand').length;
    await assert.rejects(
      retainHostedInstall176Baseline(
        {
          baselineProof,
          recipient: keys.recipient,
          retainUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
        },
        {
          encrypt,
          writer: createRecoveryVault(writerClient, 'fictional-installer176'),
          reader: createRecoveryVault(readerClient, 'fictional-installer176'),
        },
        signal,
      ),
      { message: 'HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED' },
    );
    assert.equal(calls.filter((name) => name === 'writer:PutObjectCommand').length, uploads);
    // Join the genuinely retained baseline to the existing real database lease.
    // Only a read-only transaction is acknowledged: this is intent/receipt
    // composition evidence, never an application installation claim.
    const cluster = await recoveryCluster();
    let custodyJoined = false;
    try {
      const url = await cluster.database(),
        client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
      client.on('error', () => {});
      await client.connect();
      const id = (
          await client.query(
            'SELECT system_identifier::text,current_database() AS database,(SELECT oid::text FROM pg_database WHERE datname=current_database()) AS oid FROM pg_control_system()',
          )
        ).rows[0],
        target = createHash('sha256')
          .update(JSON.stringify([id.system_identifier, id.database, id.oid]))
          .digest('hex'),
        custody = createHostedInstallCustody(writerClient, readerClient, 'fictional-installer176');
      await withHostedInstallReservation(client, target, custody, bound.baseline, signal, async (attempt) => {
        assert.deepEqual(attempt.intent.value.baseline, bound.baseline);
        await attempt.assertHeld();
        await client.query('BEGIN READ ONLY; SELECT 1; COMMIT');
        await attempt.recordCommitAcknowledged();
      });
      const checked = await custody.inspect(target, signal);
      assert.deepEqual(checked.intent.value.baseline, bound.baseline);
      assert.equal(checked.commit.value.intentSha256, checked.intent.receipt.sha256);
      assert.equal(checked.retryAuthorized, false);
      assert.equal(checked.productionReady, false);
      const again = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
      again.on('error', () => {});
      await again.connect();
      await assert.rejects(
        withHostedInstallReservation(again, target, custody, bound.baseline, signal, async () =>
          assert.fail('completed target must not repeat'),
        ),
        { message: 'HOSTED_INSTALL_CUSTODY_REVIEW_REQUIRED' },
      );
      custodyJoined = true;
    } finally {
      await cluster.close();
    }
    const operatorInstallation = afterRetained
      ? await afterRetained({ retainedProof: retained, writerClient, readerClient, directory })
      : null;
    const proof = {
      profile: `crest.synthetic-real-age-installer-retention${evidence.version}.v1`,
      directory,
      baselineSource: evidence.software.ci.sourceCommit,
      testedCommit: evidence.software.ci.testedCommit,
      baselineManifestSha256: evidence.baselineManifestSha256,
      releaseManifestSha256: evidence.releaseManifestSha256,
      candidateArtifact: evidence.software.artifact,
      retained: record,
      restored,
      ageVersion: '1.3.2',
      realAgeEncryptionAndDecryption: true,
      threeIndependentReaderVerifications: true,
      duplicateAttemptRefused: true,
      retainedBaselineRealLeaseAndIntentJoined: custodyJoined,
      applicationInstallationProven: false,
      operatorInstallation,
      localProtocolOnly: true,
      liveCloudWrites: 0,
      productionActivated: false,
      completeBackup: false,
    };
    await writeFile(join(directory, 'proof.json'), JSON.stringify(proof, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    });
    assert.deepEqual(JSON.parse(await readFile(join(directory, 'proof.json'), 'utf8')), proof);
    return proof;
  } finally {
    writerClient.destroy();
    readerClient.destroy();
  }
}
