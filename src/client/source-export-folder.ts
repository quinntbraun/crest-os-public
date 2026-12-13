import {isVolumeEdition} from '../export/volume-edition.ts';
import { customerUuid } from '../customer/customer-contract.ts';
import { isVolumeName } from '../security/source-export-profile.ts';
import { originalExportHash } from './source-export-originals.ts';
import type { SourceExportDownloadInventory } from './source-export-download-inventory.ts';
import type { createSourceExportDownloadClient } from './source-export-downloads.ts';
import type { createOriginalExportBatchReader } from './source-export-original-batches.ts';
import type { Proof } from './authentication.ts';

type Picker = (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
export type FolderGroup = 'records' | 'originals';
type Source = Readonly<{
  inventory: SourceExportDownloadInventory;
  api: ReturnType<typeof createSourceExportDownloadClient>;
  originals: ReturnType<typeof createOriginalExportBatchReader> | undefined;
  fresh: (signal: AbortSignal) => Promise<Proof>;
  progress: (verified: number, total: number) => void;
}>;
export function folderPicker(): Picker | undefined {
  if (typeof window === 'undefined' || !window.isSecureContext) return;
  const picker = (window as Window & { showDirectoryPicker?: Picker }).showDirectoryPicker;
  return typeof picker === 'function' ? picker.bind(window) : undefined;
}
export class ExportFolderConflict extends Error {
  constructor() {
    super('EXPORT_LOCAL_FILE_MISMATCH');
  }
}
function check(value: unknown): asserts value {
  if (!value) throw Error('EXPORT_LOCAL_VERIFICATION_REQUIRED');
}
async function existing(directory: FileSystemDirectoryHandle, name: string) {
  try {
    return await directory.getFileHandle(name);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return;
    throw error;
  }
}
async function writeNew(
  directory: FileSystemDirectoryHandle,
  name: string,
  bytes: Uint8Array<ArrayBuffer>,
  signal: AbortSignal,
  expiresAt: number,
) {
  signal.throwIfAborted();
  if (await existing(directory, name)) throw new ExportFolderConflict();
  check(Date.now() < expiresAt);
  const handle = await directory.getFileHandle(name, { create: true });
  const stream = await handle.createWritable({ mode: 'exclusive' } as FileSystemCreateWritableOptions);
  try {
    signal.throwIfAborted();
    if ((await handle.getFile()).size !== 0) throw new ExportFolderConflict();
    check(Date.now() < expiresAt);
    await stream.write(bytes);
    signal.throwIfAborted();
    check(Date.now() < expiresAt);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => {});
    throw error;
  }
  return handle;
}
export async function saveVerifiedFolder(
  group: FolderGroup,
  pick: Picker,
  source: Source,
  signal: AbortSignal,
) {
  const {
    inventory: { header, files },
    originals,
    progress,
    fresh,
    api,
  } = source;
  check(isVolumeEdition(header.sourceSchemaVersion) && customerUuid(header.generationId));
  const items = group === 'records' ? files : originals?.batches;
  check(items && items.length > 0);
  // The picker must be the first await on the owner's button click. Handles
  // stay local to this invocation. We never store directory access or cookies.
  let parent: FileSystemDirectoryHandle;
  try {
    parent = await pick({ mode: 'readwrite' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      return { state: 'cancelled' as const, count: 0 };
    throw error;
  }
  signal.throwIfAborted();
  await fresh(signal);
  signal.throwIfAborted();
  const directory = await parent.getDirectoryHandle('Crest-' + header.generationId, { create: true });
  const folder = await directory.getDirectoryHandle(group, { create: true });
  let verified = 0;
  const signalValid = () => {
    signal.throwIfAborted();
    check(Date.parse(header.expiresAt) > Date.now());
  };
  for (const item of items) {
    signalValid();
    const name = item.fileName;
    const record = 'partId' in item;
    check(
      record
        ? name === 'source_manifest.json' || isVolumeName(name)
        : /^crest_originals_[a-f0-9]{32}_[0-9]{6}\.zip$/.test(name),
    );
    let handle = await existing(folder, name);
    if (!handle) {
      if (record) {
        const proof = await fresh(signal);
        await api.receive(header, item, proof, signal, async (value, current) => {
          signalValid();
          check(
            value.bytes.byteLength === item.bytes && (await originalExportHash(value.bytes)) === item.sha256,
          );
          handle = await writeNew(
            folder,
            name,
            value.bytes,
            current,
            Math.min(proof.expiresAt, Date.parse(header.expiresAt)),
          );
        });
      } else {
        await originals!.receive(item.ordinal, fresh, signal, async (value, current, expiresAt) => {
          signalValid();
          check(name === value.logicalFile.fileName);
          handle = await writeNew(
            folder,
            name,
            value.bytes,
            current,
            Math.min(expiresAt, Date.parse(header.expiresAt)),
          );
        });
      }
    }
    signalValid();
    check(handle);
    const copy = await handle.getFile();
    if (copy.name !== name) throw new ExportFolderConflict();
    if (record) {
      if (copy.size !== item.bytes) throw new ExportFolderConflict();
      const bytes = new Uint8Array(await copy.arrayBuffer());
      try {
        if ((await originalExportHash(bytes)) !== item.sha256) throw new ExportFolderConflict();
      } finally {
        bytes.fill(0);
      }
    } else {
      if (!(await originals!.compareBatch(item.ordinal, copy, signal))) throw new ExportFolderConflict();
    }
    signalValid();
    progress(++verified, items.length);
  }
  return { state: 'verified' as const, count: verified };
}
