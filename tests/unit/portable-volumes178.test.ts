import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { unzipSync } from 'fflate';
import { createVolumeWriter, fileDigest, readVolume } from '../../src/export/portability-zip';
import { parseVolumeManifest } from '../../src/export/volume-manifest';
import { readOriginalBatch } from '../../src/export/original-batch-zip';
import { createSourceVolumeSpool } from '../../src/security/source-volume-spool';
import { checkVolumeOriginals } from '../../src/tooling/volume-originals';
import { originalExportFixture } from '../support/original-export-fixture';
import { parseOriginalExportInventory } from '../../src/client/source-export-originals';
import { createOriginalExportBatchReader } from '../../src/client/source-export-original-batches';
import { describeVolumes, extractVolumeFile } from '../../src/client/source-volume-files';
import { parseSourceExportDownloadFile } from '../../src/security/source-export-download-contract';
import { saveVerifiedFolder, ExportFolderConflict } from '../../src/client/source-export-folder';
vi.mock('server-only', () => ({}));

const signal = () => new AbortController().signal;
const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value) + '\n');
const fresh = async () => ({ csrfToken: 'a'.repeat(43), expiresAt: Date.now() + 30000 });
type FolderSource = Parameters<typeof saveVerifiedFolder>[2];

async function sample(count = 3) {
  const example = originalExportFixture(count);
  const copies = new Map<string, Uint8Array<ArrayBuffer>>();
  const writer = createVolumeWriter(async (volume, data) => {
    copies.set(volume.fileName, new Uint8Array(data));
  }, signal());
  const dictionary = await writer.add('source_dictionary.json', json({ tables: [] }));
  await writer.add('readme.txt', Buffer.from('Synthetic export'));
  await writer.add('controls.xlsx', Buffer.from('Fictional workbook'));
  await writer.add('account_controls.json', json({ accounts: [] }));
  await writer.flush();
  await writer.add('attachment_inventory.json', example.bytes);
  const volumes = await writer.finish();
  const { businessId, generationId, jobId } = example;
  const manifest = json({
    schemaVersion: 1,
    profile: 'crest.portable-volumes.v1',
    sourceSchemaVersion: 178,
    businessId,
    generationId,
    exportJobId: jobId,
    observedAt: example.header.completedAt,
    snapshotToken: example.value.snapshotToken,
    appReleaseId: example.header.appReleaseId,
    basis: 'all_business_history',
    currency: 'USD',
    timezone: 'America/Indiana/Indianapolis',
    validation: 'entry_account_and_history_replay',
    sourceCount: 233,
    recordCount: count,
    identityRecords: 0,
    sessionRecords: 0,
    providerRecords: 0,
    entries: '0',
    lines: '0',
    debitCents: '0',
    creditCents: '0',
    availableOriginals: count,
    pendingOriginals: 1,
    dictionarySha256: dictionary.sha256,
    inventorySha256: example.sha256,
    originalBytesIncluded: false,
    completePortableExport: false,
    completeBackup: false,
    volumes,
  });
  const root = parseVolumeManifest(manifest);
  copies.set('source_manifest.json', manifest);
  const files = Array.from(copies, ([fileName, bytes], i) =>
    parseSourceExportDownloadFile({
      partId: randomUUID(),
      ordinal: i + 1,
      fileName,
      contentType: fileName.endsWith('.zip') ? 'application/zip' : 'application/json',
      bytes: bytes.length,
      sha256: fileDigest(bytes),
    }),
  );
  const header = {
    ...example.header,
    sourceSchemaVersion: 178 as const,
    fileCount: files.length,
    totalBytes: files.reduce((n, f) => n + f.bytes, 0),
    manifestSha256: fileDigest(manifest),
  };
  const inventory = {
    formatVersion: 1,
    header,
    files,
    assurance: 'catalogue_consistency_only',
    completePortableExport: false,
    completeBackup: false,
  } as const;
  const originals = await parseOriginalExportInventory(example.bytes, header, example.sha256, signal());
  const reader = createOriginalExportBatchReader(originals, async (_inventory, file) =>
    example.contents.get(file.attachmentId)!.slice(),
  );
  const api: FolderSource['api'] = {
    catalogue: async () => {
      throw Error('unexpected');
    },
    receive: vi.fn<FolderSource['api']['receive']>(async (_header, item, _proof, current, consume) => {
      const file = parseSourceExportDownloadFile(item);
      await consume({ header, file, bytes: copies.get(file.fileName)!.slice() }, current);
    }),
    toJSON() {
      throw Error('private');
    },
  };
  const source: FolderSource = { inventory, originals: reader, api, fresh: vi.fn(fresh), progress: vi.fn() };
  return { copies, manifest, root, originals, reader, source, example };
}

function memoryDirectory() {
  const files = new Map<string, File>();
  const paths: string[] = [];
  const writes: string[] = [];
  const pick = vi.fn(async () => {
    const handle = {
      getDirectoryHandle: async (name: string) => {
        paths.push(name);
        return handle;
      },
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!files.has(name)) {
          if (!options?.create) throw new DOMException('missing', 'NotFoundError');
          files.set(name, new File([], name));
        }
        return {
          getFile: async () => files.get(name)!,
          async createWritable(options: unknown) {
            expect(options).toEqual({ mode: 'exclusive' });
            let saved: File | undefined;
            return {
              async write(data: Uint8Array<ArrayBuffer>) {
                saved = new File([data], name);
              },
              async close() {
                writes.push(name);
                files.set(name, saved!);
              },
              async abort() {
                saved = undefined;
              },
            };
          },
        };
      },
    };
    return handle as unknown as FileSystemDirectoryHandle;
  });
  return { files, paths, writes, pick };
}

it('opens exactly the catalogued ZIP members in a second decoder and in the browser', async () => {
  const { copies, manifest, source, root, example } = await sample();
  const { files } = describeVolumes(new TextDecoder().decode(manifest), source.inventory);
  expect(files).toHaveLength(5);
  for (const volume of root.volumes) {
    const archive = Buffer.from(copies.get(volume.fileName)!);
    const independent = unzipSync(archive);
    for (const item of readVolume(archive, volume)) {
      expect(fileDigest(independent[item.name]!)).toBe(fileDigest(item.bytes));
      const result = await extractVolumeFile(
        root,
        item.name,
        { name: volume.fileName, bytes: archive },
        signal(),
      );
      expect(fileDigest(result[0]!.bytes)).toBe(fileDigest(item.bytes));
      if (item.name === 'attachment_inventory.json') expect(item.bytes.equals(example.bytes)).toBe(true);
    }
  }
});

it.each([
  'duplicate',
  'path',
  'count',
  'currency',
  'unsafe amount',
  'part order',
  'anchor',
  'ambiguous JSON',
  'inventory position',
  'debit',
])('rejects manifest %s', async (issue) => {
  const { manifest } = await sample();
  const value = JSON.parse(new TextDecoder().decode(manifest));
  const first = value.volumes[0];
  if (issue === 'duplicate') first.members.push(first.members[0]);
  if (issue === 'path') first.members[2].name = '../other.csv';
  if (issue === 'count') value.sourceCount = 232;
  if (issue === 'currency') value.currency = 'CAD';
  if (issue === 'unsafe amount') value.lines = '001';
  if (issue === 'part order') first.fileName = 'crest_0000.zip';
  if (issue === 'anchor') value.dictionarySha256 = '0'.repeat(64);
  if (issue === 'inventory position') first.members.push(value.volumes[1].members.pop());
  if (issue === 'debit') value.debitCents = '1';
  const data =
    issue === 'ambiguous JSON'
      ? Buffer.from(JSON.stringify(value).replace('{', '{"schemaVersion":1,') + '\n')
      : json(value);
  expect(() => parseVolumeManifest(data)).toThrow();
});

it.each(['crc', 'hidden', 'bad path', 'unbounded', 'central name', 'deflate', 'unlisted'])(
  'checks ZIP internals beyond the transport digest for %s',
  async (issue) => {
    const { root, copies } = await sample();
    const volume = root.volumes[0]!;
    let archive = Buffer.from(copies.get(volume.fileName)!);
    const members = volume.members.map((m) => ({ ...m }));
    const directory = archive.readUInt32LE(archive.length - 6);
    if (issue === 'crc') {
      archive.writeUInt32LE(0, 14);
      archive.writeUInt32LE(0, directory + 16);
    }
    if (issue === 'bad path') members[0]!.name = '../../private';
    if (issue === 'hidden') archive = Buffer.concat([archive, Buffer.from('hidden')]);
    if (issue === 'unbounded') members[0]!.bytes = 33554433;
    if (issue === 'central name') archive[directory + 46] = 0;
    if (issue === 'deflate') archive[30 + members[0]!.name.length] = 255;
    if (issue === 'unlisted') members.pop();
    expect(() => [
      ...readVolume(archive, { ...volume, sha256: fileDigest(archive), bytes: archive.length, members }),
    ]).toThrow();
  },
);

it('separates large volumes and refuses duplicate names or any spool reuse across generation and disposal', async () => {
  const spool = await createSourceVolumeSpool(),
    other = await createSourceVolumeSpool(),
    active = signal();
  const writer = createVolumeWriter(async (volume, data) => spool.write(volume, data, active), active);
  let first;
  try {
    const contents = randomBytes(4250000);
    await writer.add('a.csv', contents);
    await expect(writer.add('a.csv', contents)).rejects.toThrow();
    await expect(writer.add('../member.csv', contents)).rejects.toThrow();
    await writer.add('b.csv', contents);
    const parts = await writer.finish();
    expect(parts).toHaveLength(2);
    first = parts[0]!;
    for (const part of parts) {
      const bytes = await spool.load(part, active);
      expect([...readVolume(bytes, part)][0]!.bytes.equals(contents)).toBe(true);
    }
    await expect(other.load(first, active)).rejects.toThrow();
    await expect(spool.load({ ...first }, active)).rejects.toThrow();
    await expect(spool.load(first, AbortSignal.abort())).rejects.toThrow();
    expect(() => JSON.stringify(spool)).toThrow();
  } finally {
    await spool.dispose();
    await other.dispose();
  }
  await expect(spool.load(first!, active)).rejects.toThrow();
});

it('re-reads every saved generation member, resumes only missing files and leaves differing files alone', async () => {
  const { source, root, copies } = await sample();
  const { files, writes, paths, pick } = memoryDirectory();
  const save = () => saveVerifiedFolder('records', pick, source, signal());
  expect(await save()).toEqual({ state: 'verified', count: 3 });
  expect(paths).toEqual(['Crest-' + root.generationId, 'records']);
  expect(writes).toEqual([...copies.keys()]);
  expect(source.api.receive).toHaveBeenCalledTimes(3);
  files.delete('crest_0002.zip');
  expect(await save()).toEqual({ state: 'verified', count: 3 });
  expect(source.api.receive).toHaveBeenCalledTimes(4);
  expect(writes.at(-1)).toBe('crest_0002.zip');
  const bad = new File([new Uint8Array(copies.get('crest_0001.zip')!.length)], 'crest_0001.zip');
  files.set(bad.name, bad);
  await expect(save()).rejects.toBeInstanceOf(ExportFolderConflict);
  expect(files.get(bad.name)).toBe(bad);
  expect(writes).toHaveLength(4);
});

it('prevents unverified records from reaching disk and stops on expiry or user cancellation', async () => {
  const { source, copies } = await sample();
  const { pick, files, writes } = memoryDirectory();
  expect(
    await saveVerifiedFolder(
      'records',
      async () => {
        throw new DOMException('cancel', 'AbortError');
      },
      source,
      signal(),
    ),
  ).toEqual({ state: 'cancelled', count: 0 });
  expect(source.fresh).not.toHaveBeenCalled();
  await expect(saveVerifiedFolder('records', pick, source, AbortSignal.abort())).rejects.toThrow();
  await expect(
    saveVerifiedFolder(
      'records',
      pick,
      { ...source, fresh: async () => ({ ...(await fresh()), expiresAt: 1 }) },
      signal(),
    ),
  ).rejects.toThrow();
  copies.get('crest_0001.zip')!.fill(0);
  await expect(saveVerifiedFolder('records', pick, source, signal())).rejects.toThrow();
  expect(files.size).toBe(0);
  expect(writes).toEqual([]);
});

it('verifies all saved receipt, supplier and photo batches independently and rejects a different generation', async () => {
  const { source, reader, originals, root } = await sample(26);
  const { files, writes, pick } = memoryDirectory();
  const save = () => saveVerifiedFolder('originals', pick, source, signal());
  expect(await save()).toEqual({ state: 'verified', count: 2 });
  expect(writes).toEqual(reader.batches.map((b) => b.fileName));
  expect(await save()).toEqual({ state: 'verified', count: 2 });
  expect(writes).toHaveLength(2);
  const dir = await mkdtemp(join(tmpdir(), 'crest-test-originals-'));
  const checkedFiles = new Map<string, string>();
  const check = (pin: string) =>
    checkVolumeOriginals(
      dir,
      root,
      pin,
      {
        profile: 'crest.source-export-original-index.v1',
        inventorySha256: originals.inventorySha256,
        files: originals.files,
      },
      signal(),
      async (file, bytes) => {
        expect(fileDigest(bytes)).toBe(file.sha256);
        checkedFiles.set(file.path, file.kind);
      },
    );
  try {
    for (const [name, file] of files)
      await writeFile(join(dir, name), new Uint8Array(await file.arrayBuffer()));
    const pin = source.inventory.header.manifestSha256;
    expect(await check(pin)).toBe(26);
    expect(checkedFiles.size).toBe(26);
    expect(new Set(checkedFiles.values())).toEqual(
      new Set(['expense_receipt', 'supplier_document', 'condition_photo']),
    );
    checkedFiles.clear();
    await expect(check('0'.repeat(64))).rejects.toThrow();
    expect(checkedFiles.size).toBe(0);
    const name = writes[0]!,
      bytes = new Uint8Array(await files.get(name)!.arrayBuffer());
    for (const offset of [6, 14, 30, bytes.length - 22, bytes.length - 23]) {
      const changed = bytes.slice();
      changed[offset] = changed[offset]! ^ 1;
      expect(() => readOriginalBatch(changed)).toThrow();
    }
    bytes[30] = 0;
    await writeFile(join(dir, name), bytes);
    await expect(check(pin)).rejects.toThrow();
    files.set(name, new File([bytes], name));
    await expect(save()).rejects.toBeInstanceOf(ExportFolderConflict);
    expect(writes).toHaveLength(2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
