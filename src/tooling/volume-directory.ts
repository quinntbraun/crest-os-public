import 'server-only';
import { constants } from 'node:fs';
import { lstat, open, opendir, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileDigest, readVolume } from '../export/portability-zip.ts';
import { parseVolumeManifest } from '../export/volume-manifest.ts';
import type { PortablePiece } from '../security/source-volume-records.ts';
import { exactCustomerObject as exact } from '../customer/customer-contract.ts';

function check(value: unknown): asserts value {
  if (!value) throw Error('EXACT_VOLUME_DIRECTORY_REQUIRED');
}
export async function readBoundedLocalFile(directory: string, name: string, limit: number) {
  check(
    /^[a-z][a-z0-9_]{0,125}\.(zip|json)$/.test(name) &&
      Number.isSafeInteger(limit) &&
      limit >= 1 &&
      limit <= 33554432,
  );
  const path = join(directory, name);
  const metadata = await lstat(path);
  check(
    metadata.isFile() &&
      !metadata.isSymbolicLink() &&
      metadata.size > 0 &&
      metadata.size <= limit &&
      metadata.nlink === 1,
  );
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const info = await file.stat();
    check(
      info.isFile() &&
        info.size === metadata.size &&
        info.ino === metadata.ino &&
        info.dev === metadata.dev &&
        info.nlink === 1,
    );
    const data = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < info.size) {
      const { bytesRead } = await file.read(data, offset, info.size - offset, offset);
      check(bytesRead > 0);
      offset += bytesRead;
    }
    const after = await file.stat();
    check(after.size === info.size && after.mtimeMs === info.mtimeMs && after.ctimeMs === info.ctimeMs);
    return data;
  } finally {
    await file.close();
  }
}
export function verifiedJson(bytes: Buffer) {
  const text = bytes.toString('utf8');
  check(Buffer.from(text).equals(bytes));
  const value: unknown = JSON.parse(text);
  check(JSON.stringify(value) + '\n' === text);
  return value;
}

// Pin a manifest hash obtained separately from the signed-in download page.
// Verify member names and lengths before decompression. At most one expanded
// volume is retained in memory regardless of total company size.
export async function openVolumeDirectory(path: string, pinnedSha256: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const directory = await realpath(resolve(path));
  const bytes = await readBoundedLocalFile(directory, 'source_manifest.json', 8388608);
  check(/^[a-f0-9]{64}$/.test(pinnedSha256) && fileDigest(bytes) === pinnedSha256);
  const manifest = parseVolumeManifest(bytes);
  const files = new Set(['source_manifest.json', ...manifest.volumes.map((v) => v.fileName)]);
  for await (const entry of await opendir(directory)) {
    check(entry.isFile() && files.delete(entry.name));
  }
  check(!files.size);
  const positions = new Map<string, number>();
  manifest.volumes.forEach((v, i) => v.members.forEach((m) => positions.set(m.name, i)));
  const loaded = new Map<string, Buffer>();
  const seen = new Set<string>();
  let position = -1;
  async function read(name: string) {
    signal.throwIfAborted();
    const index = positions.get(name);
    check(index !== undefined);
    if (index !== position) {
      position = -1;
      loaded.clear();
      const volume = manifest.volumes[index]!;
      const data = await readBoundedLocalFile(directory, volume.fileName, volume.bytes);
      for (const file of readVolume(data, volume)) loaded.set(file.name, file.bytes);
      position = index;
    }
    const value = loaded.get(name);
    check(value);
    seen.add(name);
    return value;
  }
  async function piece(file: PortablePiece) {
    check(
      exact(file, ['name', 'bytes', 'sha256', 'members']) &&
        typeof file.name === 'string' &&
        Number.isSafeInteger(file.bytes) &&
        file.bytes > 0 &&
        file.bytes <= 134217728,
    );
    check(Array.isArray(file.members) && file.members.length === Math.ceil(file.bytes / 6291456));
    const chunks: Buffer[] = [];
    let total = 0;
    for (const [i, name] of file.members.entries()) {
      check(
        name ===
          (file.members.length === 1 ? file.name : file.name + '.part' + String(i + 1).padStart(3, '0')),
      );
      const part = await read(name);
      check(part.length === Math.min(file.bytes - total, 6291456));
      chunks.push(part);
      total += part.length;
    }
    const data = chunks.length === 1 ? chunks[0]! : Buffer.concat(chunks);
    check(data.length === file.bytes && fileDigest(data) === file.sha256);
    return data;
  }
  return Object.freeze({
    manifest,
    read,
    piece,
    complete() {
      check(seen.size === positions.size);
      loaded.clear();
      position = -1;
    },
  });
}
export type VolumeDirectory = Awaited<ReturnType<typeof openVolumeDirectory>>;
