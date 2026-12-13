import 'server-only';
import { createHash } from 'node:crypto';
import { mkdir, open, opendir, realpath, lstat, rename, unlink } from 'node:fs/promises';
import { addAbortSignal, type Writable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { join, resolve, dirname } from 'node:path';
import { requireHandoff as check } from './model.ts';
import type { FileInfo } from './model.ts';

const manifest = 'manifest.json';
export const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
export const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex');
const safe = (part: string) => /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,160}$/.test(part) && !part.endsWith('.');
function member(path: string) {
  const parts = path.split('/');
  check(parts.length <= 3 && parts.every(safe), 'HANDOFF_FILENAME_REQUIRED');
  return path;
}
async function measure(root: string, path: string, signal: AbortSignal): Promise<FileInfo> {
  const file = join(root, member(path));
  const meta = await lstat(file);
  check(
    meta.isFile() && !meta.isSymbolicLink() && meta.size > 0 && meta.nlink === 1,
    'HANDOFF_FILE_REQUIRED',
  );
  const reader = await open(file, 'r');
  try {
    const hash = createHash('sha256');
    let byteSize = 0;
    const buffer = Buffer.allocUnsafe(Math.min(meta.size, 1048576));
    try {
      while (byteSize < meta.size) {
        signal.throwIfAborted();
        const { bytesRead } = await reader.read(
          buffer,
          0,
          Math.min(meta.size - byteSize, buffer.length),
          byteSize,
        );
        check(bytesRead > 0);
        hash.update(buffer.subarray(0, bytesRead));
        byteSize += bytesRead;
      }
    } finally {
      buffer.fill(0);
    }
    const now = await reader.stat();
    check(
      now.size === meta.size &&
        now.ino === meta.ino &&
        now.mtimeMs === meta.mtimeMs &&
        now.ctimeMs === meta.ctimeMs,
    );
    return { path, byteSize, sha256: hash.digest('hex') };
  } finally {
    await reader.close();
  }
}

export async function newDelivery(destination: string, signal: AbortSignal) {
  const path = resolve(destination);
  signal.throwIfAborted();
  await mkdir(path, { mode: 0o700 });
  const folder = await realpath(path);
  const entries: FileInfo[] = [];
  const reserved = new Set<string>([manifest, 'private-index.sqlite', 'incomplete.txt', 'manifest.partial']);
  const directories = new Set<string>();
  async function reserve(name: string) {
    signal.throwIfAborted();
    const file = join(folder, member(name));
    check(!reserved.has(name.toLowerCase()));
    reserved.add(name.toLowerCase());
    const parent = dirname(file);
    if (parent !== folder && !directories.has(parent)) {
      await mkdir(parent, { mode: 0o700, recursive: true });
      directories.add(parent);
    }
    return file;
  }
  async function plain(path: string, bytes: Uint8Array | string) {
    const file = await open(path, 'wx', 0o600);
    try {
      await file.writeFile(bytes);
      await file.sync();
    } finally {
      await file.close();
    }
  }
  await plain(
    join(folder, 'incomplete.txt'),
    'Unverified export. Do not use this folder without the final manifest and matching SHA-256.\n',
  );
  async function write(name: string, bytes: Uint8Array | string) {
    await plain(await reserve(name), bytes);
    const info = await measure(folder, name, signal);
    check(info.sha256 === sha256(bytes));
    entries.push(info);
  }
  async function stream(name: string, produce: (output: Writable) => Promise<void>) {
    const file = await open(await reserve(name), 'wx', 0o600);
    const output = addAbortSignal(signal, file.createWriteStream({ autoClose: false }));
    const done = finished(output, { cleanup: true });
    // A full disk can stop the consumer before the producer finishes.
    // Subscribe immediately and always observe the write and close results.
    void done.catch(() => {});
    try {
      await Promise.all([produce(output), done]);
      await file.sync();
    } finally {
      output.destroy();
      await file.close();
    }
    entries.push(await measure(folder, name, signal));
  }
  async function seal(body: Record<string, unknown>) {
    signal.throwIfAborted();
    const payload = json({ ...body, profile: 'crest.accountant-handoff.v1', files: entries });
    const digest = sha256(payload);
    await plain(join(folder, 'manifest.partial'), payload);
    check((await measure(folder, 'manifest.partial', signal)).sha256 === digest);
    signal.throwIfAborted();
    await unlink(join(folder, 'incomplete.txt'));
    await rename(join(folder, 'manifest.partial'), join(folder, manifest));
    return { files: entries.length, sha256: digest };
  }
  return { folder, write, stream, seal, signal };
}
export type Delivery = Awaited<ReturnType<typeof newDelivery>>;

// The digest must be supplied separately, never read from the downloaded tree.
export async function verifyHandoff(path: string, pin: string, signal: AbortSignal) {
  const root = await realpath(path);
  const info = await measure(root, manifest, signal);
  check(info.sha256 === pin && info.byteSize <= 134217728, 'HANDOFF_PIN_REQUIRED');
  const input = await open(join(root, manifest), 'r');
  const bytes = await input.readFile().finally(() => input.close());
  check(sha256(bytes) === pin);
  const content = JSON.parse(bytes.toString('utf8'));
  check(
    content.profile === 'crest.accountant-handoff.v1' &&
      Array.isArray(content.files) &&
      content.files.length > 0,
  );
  const expected = new Map<string, FileInfo>();
  for (const record of content.files as FileInfo[]) {
    check(record.path !== manifest && !expected.has(member(record.path)));
    expected.set(record.path, record);
  }
  async function inspect(prefix: string) {
    let count = 0;
    for await (const entry of await opendir(join(root, prefix))) {
      signal.throwIfAborted();
      count++;
      const key = member(prefix + entry.name);
      if (entry.isDirectory()) {
        check(key.split('/').length < 3);
        await inspect(key + '/');
        continue;
      }
      const record = expected.get(key);
      check(record && entry.isFile());
      const item = await measure(root, key, signal);
      check(record.byteSize === item.byteSize && record.sha256 === item.sha256);
      expected.delete(key);
    }
    check(count > 0);
  }
  expected.set(manifest, info);
  await inspect('');
  check(expected.size === 0);
  return { verified: true, files: content.files.length, sha256: pin };
}
