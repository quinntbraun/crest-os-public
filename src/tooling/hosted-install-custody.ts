import {statementCsv184SourceProfile} from './statement-csv184-identity.ts';
import {settlementClose183SourceProfile} from './settlement-close183-identity.ts';
import {physicalMoney182SourceProfile} from './physical-money182-identity.ts';
import {reviewedBooks181SourceProfile} from './reviewed-books181-identity.ts';
import {fieldService180SourceProfile} from './field-service180-identity.ts';
import {checkedReports179SourceProfile} from './checked-reports179-identity.ts';
import { operations178SourceProfile } from './operations178-identity.ts';
// Private operator evidence only. This does not grant installation, release
// acceptance, SQL execution or authority to retry an interrupted installation.
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import {
  S3Client,
  ListObjectVersionsCommand,
  PutObjectCommand,
  GetObjectCommand,
  GetObjectRetentionCommand,
} from '@aws-sdk/client-s3';
import { schemaMigrationLock } from '../security/schema-migration-lock.ts';
import { managedBackup169SourceProfile } from './managed-backup169-catalog.ts';
import { ownerOperations177SourceProfile } from './owner-operations177-identity.ts';
import { resolutionReference176SourceProfile } from './resolution-reference176-identity.ts';
import { createRecoveryVault } from './recovery-vault.ts';
import type { RecoveryVaultArtifact } from './recovery-vault.ts';

const sha = /^[a-f0-9]{64}$/,
  uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const encode = (value: unknown) => JSON.stringify(value) + '\n';
const maximum = 32768;
export class HostedInstallCustodyError extends Error {
  constructor() {
    super('HOSTED_INSTALL_CUSTODY_REVIEW_REQUIRED');
    this.name = 'HostedInstallCustodyError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new HostedInstallCustodyError();
}
function fields(value: unknown, names: string[]): asserts value is Record<string, unknown> {
  require(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).sort().join(',') === [...names].sort().join(','),
  );
}
function date(value: unknown): asserts value is string {
  require(
    typeof value === 'string' &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString() === value,
  );
}
function version(value: unknown): asserts value is string {
  require(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 1024 &&
      value !== 'null' &&
      !/[\s\p{Cc}]/u.test(value),
  );
}
export type HostedInstallBaseline = Readonly<{
  sourceCommit: string;
  migrationRegistrySha256: string;
  historySha256: string;
  source: RecoveryVaultArtifact;
  application: RecoveryVaultArtifact;
  history: RecoveryVaultArtifact;
}>;
function baseline(value: unknown): HostedInstallBaseline {
  fields(value, [
    'sourceCommit',
    'migrationRegistrySha256',
    'historySha256',
    'source',
    'application',
    'history',
  ]);
  require(
    typeof value.sourceCommit === 'string' &&
      /^[a-f0-9]{40}$/.test(value.sourceCommit) &&
      (value.migrationRegistrySha256 === managedBackup169SourceProfile.migrationRegistrySha256 ||
        (fieldService180SourceProfile.registered&&value.migrationRegistrySha256===fieldService180SourceProfile.migrationRegistrySha256)||
        (reviewedBooks181SourceProfile.registered&&value.migrationRegistrySha256===reviewedBooks181SourceProfile.migrationRegistrySha256)||
        (physicalMoney182SourceProfile.registered&&value.migrationRegistrySha256===physicalMoney182SourceProfile.migrationRegistrySha256)||
        (settlementClose183SourceProfile.registered&&value.migrationRegistrySha256===settlementClose183SourceProfile.migrationRegistrySha256)||
        (statementCsv184SourceProfile.registered&&value.migrationRegistrySha256===statementCsv184SourceProfile.migrationRegistrySha256)||
        (checkedReports179SourceProfile.registered&&value.migrationRegistrySha256===checkedReports179SourceProfile.migrationRegistrySha256)||
        (operations178SourceProfile.registered&&value.migrationRegistrySha256===operations178SourceProfile.migrationRegistrySha256)||
        (ownerOperations177SourceProfile.registered &&
          value.migrationRegistrySha256 === ownerOperations177SourceProfile.migrationRegistrySha256) ||
        (resolutionReference176SourceProfile.registered &&
          value.migrationRegistrySha256 === resolutionReference176SourceProfile.migrationRegistrySha256)) &&
      typeof value.historySha256 === 'string' &&
      sha.test(value.historySha256),
  );
  const artifacts = ['source', 'application', 'history'].map((name) => {
    const item = value[name];
    fields(item, ['key', 'versionId', 'byteSize', 'sha256', 'retainUntil']);
    require(
      typeof item.key === 'string' &&
        /^recovery\/[a-f0-9-]{36}\/artifacts\/[a-f0-9-]{36}\.age$/.test(item.key) &&
        Number.isSafeInteger(item.byteSize) &&
        (item.byteSize as number) >= 21 &&
        (item.byteSize as number) <= 1073741824 &&
        typeof item.sha256 === 'string' &&
        sha.test(item.sha256),
    );
    version(item.versionId);
    date(item.retainUntil);
    return Object.freeze({ ...item }) as RecoveryVaultArtifact;
  });
  require(new Set(artifacts.map((item) => item.key)).size === 3);
  return Object.freeze({
    sourceCommit: value.sourceCommit,
    migrationRegistrySha256: value.migrationRegistrySha256,
    historySha256: value.historySha256,
    source: artifacts[0]!,
    application: artifacts[1]!,
    history: artifacts[2]!,
  });
}
type Intent = Readonly<{
  profile: 'crest.hosted-install-intent.v1';
  targetSha256: string;
  attemptId: string;
  recordedAt: string;
  retainUntil: string;
  baseline: HostedInstallBaseline;
}>;
type Commit = Readonly<{
  profile: 'crest.hosted-install-commit-acknowledgement.v1';
  targetSha256: string;
  attemptId: string;
  recordedAt: string;
  retainUntil: string;
  intentSha256: string;
}>;
type Receipt = Readonly<{ key: string; versionId: string; sha256: string }>;
type IntentHandle = Readonly<{ value: Intent; receipt: Receipt }>;
type StoreOperations = Readonly<{
  reserve: (target: string, input: HostedInstallBaseline, signal: AbortSignal) => Promise<IntentHandle>;
  acknowledge: (target: string, intent: IntentHandle, signal: AbortSignal) => Promise<Receipt>;
}>;
function prefix(target: string) {
  require(sha.test(target));
  return 'recovery/installer/v1/' + target + '/';
}
const stores = new WeakMap<object, StoreOperations>();

export function createB2HostedInstallCustody(
  input: Readonly<{
    region: string;
    bucket: string;
    writer: Readonly<{ accessKeyId: string; secretAccessKey: string }>;
    reader: Readonly<{ accessKeyId: string; secretAccessKey: string }>;
  }>,
) {
  fields(input, ['region', 'bucket', 'writer', 'reader']);
  require(/^[a-z]{2}-[a-z]+-[0-9]{3}$/.test(input.region));
  for (const credential of [input.writer, input.reader]) {
    fields(credential, ['accessKeyId', 'secretAccessKey']);
    require(
      [credential.accessKeyId, credential.secretAccessKey].every(
        (value) =>
          typeof value === 'string' &&
          value.length >= 16 &&
          value.length <= 512 &&
          !/[\s\p{Cc}]/u.test(value),
      ),
    );
  }
  require(input.writer.accessKeyId !== input.reader.accessKeyId);
  const config = {
    region: input.region,
    endpoint: `https://s3.${input.region}.backblazeb2.com`,
    forcePathStyle: true,
    maxAttempts: 1,
    requestChecksumCalculation: 'WHEN_REQUIRED' as const,
    responseChecksumValidation: 'WHEN_REQUIRED' as const,
    requestHandler: { connectionTimeout: 5000, requestTimeout: 60000, throwOnRequestTimeout: true },
  };
  const writer = new S3Client({ ...config, credentials: input.writer }),
    reader = new S3Client({ ...config, credentials: input.reader });
  try {
    return Object.freeze({
      custody: createHostedInstallCustody(writer, reader, input.bucket),
      close() {
        writer.destroy();
        reader.destroy();
      },
      toJSON(): never {
        throw new HostedInstallCustodyError();
      },
    });
  } catch {
    writer.destroy();
    reader.destroy();
    throw new HostedInstallCustodyError();
  }
}

// SDK seam for protocol tests. Production composition must provide separate
// pinned B2 uploader/reader clients with maxAttempts1 and private bucket access.
export function createHostedInstallCustody(writer: S3Client, reader: S3Client, bucket: string) {
  require(
    writer instanceof S3Client &&
      reader instanceof S3Client &&
      writer !== reader &&
      /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket),
  );
  const vault = createRecoveryVault(reader, bucket);
  async function inspect(target: string, external: AbortSignal) {
    try {
      const signal = AbortSignal.any([external, AbortSignal.timeout(60000)]),
        root = prefix(target);
      signal.throwIfAborted();
      const result = await reader.send(
        new ListObjectVersionsCommand({ Bucket: bucket, Prefix: root, MaxKeys: 10 }),
        { abortSignal: signal },
      );
      // Never hide an earlier intent behind a current version or delete marker.
      require(
        result.IsTruncated === false && !result.DeleteMarkers?.length && !result.CommonPrefixes?.length,
      );
      const objects = result.Versions ?? [];
      require(objects.length <= 2);
      const names = new Set<string>();
      const records = new Map<string, { text: string; receipt: Receipt; value: Intent | Commit }>();
      for (const object of objects) {
        require(object.Key === root + 'intent.json' || object.Key === root + 'commit.json');
        require(
          !names.has(object.Key) &&
            object.IsLatest === true &&
            Number.isSafeInteger(object.Size) &&
            object.Size! > 0 &&
            object.Size! <= maximum,
        );
        names.add(object.Key);
        version(object.VersionId);
        const retention = await reader.send(
          new GetObjectRetentionCommand({ Bucket: bucket, Key: object.Key, VersionId: object.VersionId }),
          { abortSignal: signal },
        );
        require(
          retention.Retention?.Mode === 'COMPLIANCE' && retention.Retention.RetainUntilDate instanceof Date,
        );
        const response = await reader.send(
          new GetObjectCommand({ Bucket: bucket, Key: object.Key, VersionId: object.VersionId }),
          { abortSignal: signal },
        );
        const body = response.Body;
        let bytes = 0;
        const chunks: Uint8Array[] = [];
        try {
          require(
            response.VersionId === object.VersionId &&
              response.ContentLength === object.Size &&
              response.ContentType === 'application/json' &&
              body &&
              Symbol.asyncIterator in body,
          );
          for await (const chunk of body as AsyncIterable<Uint8Array>) {
            signal.throwIfAborted();
            require(chunk instanceof Uint8Array);
            bytes += chunk.byteLength;
            require(bytes <= maximum);
            chunks.push(chunk);
          }
        } finally {
          if (body && 'destroy' in body && typeof body.destroy === 'function') body.destroy();
        }
        require(bytes === object.Size);
        const text = Buffer.concat(chunks).toString('utf8'),
          value: unknown = JSON.parse(text);
        const isIntent = object.Key.endsWith('/intent.json');
        fields(
          value,
          isIntent
            ? ['profile', 'targetSha256', 'attemptId', 'recordedAt', 'retainUntil', 'baseline']
            : ['profile', 'targetSha256', 'attemptId', 'recordedAt', 'retainUntil', 'intentSha256'],
        );
        require(
          value.targetSha256 === target && typeof value.attemptId === 'string' && uuid.test(value.attemptId),
        );
        date(value.recordedAt);
        date(value.retainUntil);
        require(
          Date.parse(value.retainUntil) > Date.now() &&
            retention.Retention.RetainUntilDate.getTime() >= Date.parse(value.retainUntil),
        );
        if (isIntent) {
          require(value.profile === 'crest.hosted-install-intent.v1');
          require(encode({ ...value, baseline: baseline(value.baseline) }) === text);
        } else
          require(
            value.profile === 'crest.hosted-install-commit-acknowledgement.v1' &&
              typeof value.intentSha256 === 'string' &&
              sha.test(value.intentSha256) &&
              encode(value) === text,
          );
        records.set(isIntent ? 'intent' : 'commit', {
          text,
          receipt: Object.freeze({ key: object.Key, versionId: object.VersionId, sha256: hash(text) }),
          value: value as Intent | Commit,
        });
      }
      const intent = records.get('intent'),
        commit = records.get('commit');
      require(
        !commit ||
          (intent &&
            commit.value.attemptId === intent.value.attemptId &&
            (commit.value as Commit).intentSha256 === hash(intent.text) &&
            commit.value.retainUntil === intent.value.retainUntil &&
            Date.parse(commit.value.recordedAt) >= Date.parse(intent.value.recordedAt)),
      );
      signal.throwIfAborted();
      return Object.freeze({
        intent: intent ? Object.freeze({ value: intent.value as Intent, receipt: intent.receipt }) : null,
        commit: commit ? Object.freeze({ value: commit.value as Commit, receipt: commit.receipt }) : null,
        retryAuthorized: false as const,
        productionReady: false as const,
      });
    } catch {
      throw new HostedInstallCustodyError();
    }
  }
  async function publish(
    target: string,
    name: 'intent' | 'commit',
    value: Intent | Commit,
    signal: AbortSignal,
  ) {
    const key = prefix(target) + name + '.json',
      text = encode(value),
      bytes = Buffer.from(text);
    require(bytes.length <= maximum);
    signal.throwIfAborted();
    // Advisory serialization belongs to the database lease below. B2's API is
    // not assumed to implement Amazon's conditional-write semantics.
    const written = await writer.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentLength: bytes.length,
        ContentMD5: createHash('md5').update(bytes).digest('base64'),
        ContentType: 'application/json',
        CacheControl: 'no-store',
        ObjectLockMode: 'COMPLIANCE',
        ObjectLockRetainUntilDate: new Date(value.retainUntil),
      }),
      { abortSignal: signal },
    );
    version(written.VersionId);
    const checked = await inspect(target, signal),
      found = checked[name];
    require(found?.receipt.versionId === written.VersionId && found.receipt.sha256 === hash(text));
    return found.receipt;
  }
  const operations: StoreOperations = Object.freeze({
    async reserve(target: string, input: HostedInstallBaseline, signal: AbortSignal) {
      const accepted = baseline(input),
        before = await inspect(target, signal);
      require(!before.intent && !before.commit);
      const now = Date.now(),
        retainUntil = new Date(now + 30 * 86400000).toISOString();
      for (const artifact of [accepted.source, accepted.application, accepted.history]) {
        require(Date.parse(artifact.retainUntil) >= Date.parse(retainUntil));
        await vault.verify(artifact, signal);
      }
      const value: Intent = Object.freeze({
        profile: 'crest.hosted-install-intent.v1',
        targetSha256: target,
        attemptId: randomUUID(),
        recordedAt: new Date().toISOString(),
        retainUntil,
        baseline: accepted,
      });
      const receipt = await publish(target, 'intent', value, signal);
      return Object.freeze({ value, receipt });
    },
    async acknowledge(
      target: string,
      intent: Readonly<{ value: Intent; receipt: Receipt }>,
      signal: AbortSignal,
    ) {
      const before = await inspect(target, signal);
      require(before.intent && !before.commit && encode(before.intent) === encode(intent));
      const value: Commit = Object.freeze({
        profile: 'crest.hosted-install-commit-acknowledgement.v1',
        targetSha256: target,
        attemptId: intent.value.attemptId,
        recordedAt: new Date().toISOString(),
        retainUntil: intent.value.retainUntil,
        intentSha256: intent.receipt.sha256,
      });
      return publish(target, 'commit', value, signal);
    },
  });
  const store = Object.freeze({
    inspect,
    toJSON(): never {
      throw new HostedInstallCustodyError();
    },
  });
  stores.set(store, operations);
  return store;
}

export async function withHostedInstallReservation<T>(
  client: pg.Client,
  targetSha256: string,
  custody: ReturnType<typeof createHostedInstallCustody>,
  input: HostedInstallBaseline,
  external: AbortSignal,
  work: (
    attempt: Readonly<{
      intent: IntentHandle;
      signal: AbortSignal;
      assertHeld: () => Promise<void>;
      recordCommitAcknowledged: () => Promise<Receipt>;
    }>,
  ) => Promise<T>,
) {
  require(
    client instanceof pg.Client &&
      stores.has(custody) &&
      sha.test(targetSha256) &&
      typeof work === 'function',
  );
  const operations = stores.get(custody)!;
  const controller = new AbortController(),
    signal = AbortSignal.any([external, controller.signal, AbortSignal.timeout(900000)]);
  let locked = false,
    closing = false;
  const lost = () => controller.abort(),
    abort = () => {
      void client.end().catch(() => {});
    };
  client.on('error', lost);
  client.once('end', lost);
  signal.addEventListener('abort', abort, { once: true });
  const query = async (sql: string, values: unknown[] = []) => {
    signal.throwIfAborted();
    const result = await client.query(sql, values);
    signal.throwIfAborted();
    return result;
  };
  async function assertHeld() {
    const row = (
      await query(
        "SELECT EXISTS(SELECT FROM pg_catalog.pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND classid=$1::oid AND objid=$2::oid AND objsubid=2 AND mode='ExclusiveLock' AND granted) AS held",
        [...schemaMigrationLock],
      )
    ).rows[0];
    require(locked && !closing && row?.held === true);
  }
  try {
    await query("SET statement_timeout='5s'; SET lock_timeout='2s'");
    const id = (
      await query(
        "SELECT system_identifier::text,current_database() AS database,(SELECT oid::text FROM pg_database WHERE datname=current_database()) AS oid,current_setting('server_version_num') AS version FROM pg_control_system()",
      )
    ).rows[0];
    require(
      id &&
        /^17\d{4}$/.test(id.version) &&
        hash(JSON.stringify([id.system_identifier, id.database, id.oid])) === targetSha256,
    );
    require(
      (
        await query('SELECT pg_try_advisory_lock($1::integer,$2::integer) AS acquired', [
          ...schemaMigrationLock,
        ])
      ).rows[0]?.acquired === true,
    );
    locked = true;
    await assertHeld();
    const intent = await operations.reserve(targetSha256, input, signal);
    await assertHeld();
    let acknowledged = false,
      acknowledging = false;
    const result = await work(
      Object.freeze({
        intent,
        signal,
        assertHeld,
        async recordCommitAcknowledged() {
          require(!acknowledged && !acknowledging);
          acknowledging = true;
          try {
            await assertHeld();
            const receipt = await operations.acknowledge(targetSha256, intent, signal);
            await assertHeld();
            acknowledged = true;
            return receipt;
          } finally {
            acknowledging = false;
          }
        },
      }),
    );
    require(acknowledged && !acknowledging);
    await assertHeld();
    return result;
  } catch {
    throw new HostedInstallCustodyError();
  } finally {
    closing = true;
    if (locked && !signal.aborted)
      await client
        .query('SELECT pg_advisory_unlock($1::integer,$2::integer)', [...schemaMigrationLock])
        .catch(() => {});
    controller.abort();
    await client.end().catch(() => {});
    signal.removeEventListener('abort', abort);
    client.removeListener('error', lost);
    client.removeListener('end', lost);
  }
}
