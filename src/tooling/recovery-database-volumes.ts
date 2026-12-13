import { createHash, randomUUID } from 'node:crypto';
import { open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { RecoveryVaultArtifact } from './recovery-vault.ts';
import { recoveryAgeCiphertextLimit } from './recovery-encryption-limits.ts';

// V178 worker protocol. One pg_dump, one database snapshot, no plaintext file
// at capture. Each part is independently age-authenticated and vault-verified.
export const recoveryDatabasePartBytes = 64 * 1024 * 1024;
export const recoveryDatabaseVolumeLimit = 8 * 1024 * 1024 * 1024;
export const recoveryArchiveMetadataLimit = 128 * 1024 * 1024;
const prefix = Buffer.from('PGDMP');
type Digest = Readonly<{ byteSize: number; sha256: string }>;
type File = Readonly<{ path: string; plaintext: Digest; ciphertext: Digest }>;
export type RecoveryDatabasePart = Readonly<{
  offset: number;
  artifact: RecoveryVaultArtifact;
  plaintext: Digest;
}>;
function ensure(value: unknown): asserts value {
  if (!value) throw Error('RECOVERY_DATABASE_VOLUMES_REQUIRED');
}
function digest(data: Uint8Array) {
  return createHash('sha256').update(data).digest('hex');
}
export async function sealDatabaseParts(
  source: AsyncIterable<Uint8Array>,
  encrypt: (part: Buffer) => Promise<File>,
  signal: AbortSignal,
) {
  const content = createHash('sha256');
  const staged = Buffer.allocUnsafe(recoveryDatabasePartBytes);
  const parts: (File & { offset: number })[] = [];
  let size = 0,
    offset = 0,
    finished = false;
  async function seal() {
    signal.throwIfAborted();
    const part = staged.subarray(0, size);
    ensure(size > 0 && (offset !== 0 || part.subarray(0, prefix.length).equals(prefix)));
    const expected = digest(part);
    const file = await encrypt(part);
    parts.push(Object.freeze({ ...file, offset }));
    ensure(
      file.plaintext.byteSize === part.length &&
        file.plaintext.sha256 === expected &&
        file.ciphertext.byteSize > part.length &&
        file.ciphertext.byteSize <= recoveryAgeCiphertextLimit(part.length),
    );
    offset += size;
    size = 0;
  }
  try {
    for await (const bytes of source) {
      signal.throwIfAborted();
      ensure(bytes instanceof Uint8Array && offset + size + bytes.byteLength <= recoveryDatabaseVolumeLimit);
      content.update(bytes);
      for (let start = 0; start < bytes.byteLength; ) {
        const n = Math.min(staged.length - size, bytes.byteLength - start);
        staged.set(bytes.subarray(start, start + n), size);
        size += n;
        start += n;
        if (size === staged.length) await seal();
      }
    }
    if (size) await seal();
    ensure(offset > 0);
    signal.throwIfAborted();
    finished = true;
    return Object.freeze({
      plaintext: Object.freeze({ byteSize: offset, sha256: content.digest('hex') }),
      parts: Object.freeze(parts),
    });
  } finally {
    staged.fill(0);
    if (!finished) await Promise.allSettled(parts.map(({ path }) => unlink(path)));
  }
}

export function checkDatabaseParts(parts: readonly RecoveryDatabasePart[], expected: Digest) {
  ensure(
    Number.isSafeInteger(expected.byteSize) &&
      expected.byteSize >= prefix.length &&
      expected.byteSize <= recoveryDatabaseVolumeLimit &&
      /^[a-f0-9]{64}$/.test(expected.sha256),
  );
  ensure(parts.length === Math.ceil(expected.byteSize / recoveryDatabasePartBytes));
  const keys = new Set<string>();
  for (const [index, { offset, plaintext, artifact }] of parts.entries()) {
    ensure(offset === index * recoveryDatabasePartBytes && !keys.has(artifact.key));
    keys.add(artifact.key);
    ensure(
      plaintext.byteSize === Math.min(expected.byteSize - offset, recoveryDatabasePartBytes) &&
        /^[a-f0-9]{64}$/.test(plaintext.sha256) &&
        artifact.byteSize > plaintext.byteSize &&
        artifact.byteSize <= recoveryAgeCiphertextLimit(plaintext.byteSize),
    );
  }
}

// Restore-side plaintext stays inside the already isolated destination. Check
// the assembled byte stream as well as each authenticated part. No SQL here.
export async function restoreDatabaseParts(
  parts: readonly RecoveryDatabasePart[],
  expected: Digest,
  directory: string,
  restore: (part: RecoveryDatabasePart) => Promise<string>,
  signal: AbortSignal,
) {
  checkDatabaseParts(parts, expected);
  signal.throwIfAborted();
  const path = join(directory, 'recovered-database-' + randomUUID() + '.dump');
  const output = await open(path, 'wx', 0o600);
  const content = createHash('sha256');
  let complete = false,
    total = 0;
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    for (const part of parts) {
      signal.throwIfAborted();
      const source = await restore(part);
      try {
        const file = await open(source, 'r');
        try {
          const info = await file.stat();
          ensure(info.isFile() && info.size === part.plaintext.byteSize);
          const hash = createHash('sha256');
          for (let consumed = 0; consumed < info.size; ) {
            signal.throwIfAborted();
            const { bytesRead } = await file.read(buffer, 0, Math.min(buffer.length, info.size - consumed));
            ensure(bytesRead > 0);
            const bytes = buffer.subarray(0, bytesRead);
            if (total < prefix.length)
              ensure(
                bytes.subarray(0, prefix.length - total).equals(prefix.subarray(total, total + bytesRead)),
              );
            hash.update(bytes);
            content.update(bytes);
            for (let written = 0; written < bytesRead; ) {
              const { bytesWritten } = await output.write(bytes, written, bytesRead - written);
              ensure(bytesWritten > 0);
              written += bytesWritten;
            }
            total += bytesRead;
            consumed += bytesRead;
          }
          ensure(hash.digest('hex') === part.plaintext.sha256 && (await file.stat()).size === info.size);
        } finally {
          await file.close();
        }
      } finally {
        await unlink(source);
      }
    }
    ensure(total === expected.byteSize && content.digest('hex') === expected.sha256);
    await output.sync();
    ensure((await output.stat()).size === expected.byteSize);
    await output.close();
    signal.throwIfAborted();
    complete = true;
    return path;
  } finally {
    buffer.fill(0);
    if (!complete) {
      await output.close().catch(() => {});
      await unlink(path);
    }
  }
}
