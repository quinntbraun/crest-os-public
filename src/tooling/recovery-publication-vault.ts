// Private vault access for publication and independent restore tooling. The
// application server and the worker have no purpose for either credential.
import { createHash } from 'node:crypto';
import {
  GetObjectCommand,
  GetObjectRetentionCommand,
  HeadObjectCommand,
  ListObjectVersionsCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { day, digest, ensure, fields, natural, sha, time } from './recovery-publication-approval.ts';
import type { RecoveryVaultArtifact } from './recovery-vault.ts';

export const catalogBytes = 32 * 1024 * 1024;
const id = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const metadataKey = new RegExp('^recovery/' + id + '/(?:complete|dependencies)\\.json$');
const artifactKey = new RegExp('^recovery/' + id + '/artifacts/' + id + '\\.age$');

function version(value: unknown): asserts value is string {
  ensure(typeof value === 'string' && value !== 'null' && /^[\x21-\x7e]{1,1024}$/.test(value));
}
export type VaultVersion = Readonly<{ key: string; versionId: string; byteSize: number }>;
export function checkReceipt(
  value: unknown,
  kind: 'age' | 'metadata' = 'age',
): asserts value is RecoveryVaultArtifact {
  fields(value, ['key', 'versionId', 'byteSize', 'sha256', 'retainUntil']);
  ensure(typeof value.key === 'string' && (kind === 'age' ? artifactKey : metadataKey).test(value.key));
  version(value.versionId);
  digest(value.sha256);
  time(value.retainUntil);
  natural(
    value.byteSize,
    1,
    kind === 'age' ? 1024 * 1024 * 1024 : value.key.endsWith('/complete.json') ? 65536 : catalogBytes,
  );
}
export function objectRef(bucket: string, object: VaultVersion) {
  version(object.versionId);
  ensure(artifactKey.test(object.key) || metadataKey.test(object.key));
  return { Bucket: bucket, Key: object.key, VersionId: object.versionId };
}
const bounded = (signal: AbortSignal) => AbortSignal.any([signal, AbortSignal.timeout(60000)]);
export type CatalogReader = ReturnType<typeof createCatalogReader>;

export function createCatalogReader(client: S3Client, bucket: string) {
  ensure(client instanceof S3Client && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket));
  async function list(signal: AbortSignal) {
    let key: string | undefined,
      versionId: string | undefined,
      total = 0,
      pages = 0;
    const versions = new Map<string, VaultVersion>(),
      seen = new Set<string>();
    // The whole private bucket counts against admission, including orphaned
    // objects. Never use a latest-only listing to infer a recovery point.
    for (;;) {
      signal.throwIfAborted();
      ensure(++pages <= 10000);
      const response = await client.send(
        new ListObjectVersionsCommand({
          Bucket: bucket,
          MaxKeys: 1000,
          ...(key ? { KeyMarker: key, VersionIdMarker: versionId } : {}),
        }),
        { abortSignal: bounded(signal) },
      );
      ensure(
        typeof response.IsTruncated === 'boolean' &&
          !response.DeleteMarkers?.length &&
          !response.CommonPrefixes?.length,
      );
      ensure(!response.Name || response.Name === bucket);
      for (const item of response.Versions ?? []) {
        const name = item.Key;
        version(item.VersionId);
        natural(item.Size);
        ensure(typeof name === 'string' && name.length >= 1 && name.length <= 1024);
        total += item.Size;
        natural(total);
        if (!name.startsWith('recovery/')) continue;
        ensure(
          (artifactKey.test(name) || metadataKey.test(name)) && item.IsLatest === true && !versions.has(name),
        );
        versions.set(name, Object.freeze({ key: name, versionId: item.VersionId, byteSize: item.Size }));
        ensure(versions.size <= 1000000);
      }
      if (!response.IsTruncated) break;
      key = response.NextKeyMarker;
      versionId = response.NextVersionIdMarker;
      ensure(typeof key === 'string' && key.length > 0 && key.length <= 1024 && !seen.has(key));
      version(versionId);
      seen.add(key);
    }
    signal.throwIfAborted();
    return { totalBytes: total, versions: versions as ReadonlyMap<string, VaultVersion> };
  }
  async function lock(value: VaultVersion, signal: AbortSignal) {
    const result = await client.send(new GetObjectRetentionCommand(objectRef(bucket, value)), {
      abortSignal: bounded(signal),
    });
    const when = result.Retention?.RetainUntilDate;
    ensure(
      result.Retention?.Mode === 'COMPLIANCE' && when instanceof Date && Number.isFinite(when.getTime()),
    );
    return when.toISOString();
  }
  async function protectedVersion(receipt: RecoveryVaultArtifact, minimum: string, signal: AbortSignal) {
    const metadata = metadataKey.test(receipt.key);
    checkReceipt(receipt, metadata ? 'metadata' : 'age');
    const head = await client.send(new HeadObjectCommand(objectRef(bucket, receipt)), {
      abortSignal: bounded(signal),
    });
    ensure(
      head.VersionId === receipt.versionId &&
        head.ContentLength === receipt.byteSize &&
        head.DeleteMarker !== true &&
        head.ContentType === (metadata ? 'application/json' : 'application/octet-stream'),
    );
    const actual = await lock(receipt, signal);
    ensure(time(actual) >= Math.max(time(receipt.retainUntil), time(minimum), Date.now() + 1));
    return actual;
  }
  async function read(value: VaultVersion, external: AbortSignal) {
    ensure(metadataKey.test(value.key));
    natural(value.byteSize, 1, value.key.endsWith('/complete.json') ? 65536 : catalogBytes);
    const signal = bounded(external);
    const actual = await lock(value, signal);
    const result = await client.send(new GetObjectCommand(objectRef(bucket, value)), { abortSignal: signal });
    const body = result.Body;
    try {
      ensure(
        body &&
          Symbol.asyncIterator in body &&
          result.VersionId === value.versionId &&
          result.ContentLength === value.byteSize &&
          result.DeleteMarker !== true &&
          result.ContentType === 'application/json',
      );
      const data = Buffer.alloc(value.byteSize);
      let offset = 0;
      for await (const chunk of body as AsyncIterable<Uint8Array>) {
        signal.throwIfAborted();
        ensure(chunk instanceof Uint8Array && offset + chunk.length <= value.byteSize);
        data.set(chunk, offset);
        offset += chunk.length;
      }
      ensure(offset === value.byteSize);
      const source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
      signal.throwIfAborted();
      const receipt = Object.freeze({
        key: value.key,
        versionId: value.versionId,
        byteSize: value.byteSize,
        sha256: sha(data),
        retainUntil: actual,
      });
      return { source, receipt };
    } finally {
      if (body && 'destroy' in body && typeof body.destroy === 'function') body.destroy();
    }
  }
  return Object.freeze({ list, lock, read, protectedVersion });
}

export function createMetadataWriter(client: S3Client, bucket: string, reader: CatalogReader) {
  ensure(client instanceof S3Client && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket));
  return async (key: string, source: string, retainUntil: string, external: AbortSignal) => {
    ensure(
      metadataKey.test(key) && time(retainUntil) > Date.now() && time(retainUntil) <= Date.now() + 500 * day,
    );
    const body = Buffer.from(source);
    natural(body.length, 1, key.endsWith('/complete.json') ? 65536 : catalogBytes);
    ensure((await client.config.maxAttempts()) === 1);
    external.throwIfAborted();
    const result = await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentLength: body.length,
        ContentMD5: createHash('md5').update(body).digest('base64'),
        ContentType: 'application/json',
        CacheControl: 'no-store',
        ObjectLockMode: 'COMPLIANCE',
        ObjectLockRetainUntilDate: new Date(retainUntil),
      }),
      { abortSignal: bounded(external) },
    );
    version(result.VersionId);
    const { receipt, source: actual } = await reader.read(
      { key, versionId: result.VersionId, byteSize: body.length },
      external,
    );
    ensure(
      actual === source && receipt.sha256 === sha(body) && time(receipt.retainUntil) >= time(retainUntil),
    );
    return receipt;
  };
}
