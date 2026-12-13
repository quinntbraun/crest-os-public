import 'server-only';
import { opendir, realpath } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { readOriginalBatch, originalBatchMaximum } from '../export/original-batch-zip.ts';
import { exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { fileDigest } from '../export/portability-zip.ts';
import type { VolumeManifest } from '../export/volume-manifest.ts';
import { parseSourceExportDownloadHeader } from '../security/source-export-download-contract.ts';
import type { ExportOriginalIndex } from '../security/source-export-original-index.ts';
import { readBoundedLocalFile, verifiedJson } from './volume-directory.ts';

function check(value: unknown): asserts value {
  if (!value) throw Error('EXACT_ORIGINAL_BATCH_REQUIRED');
}
export async function checkVolumeOriginals(
  path: string,
  root: VolumeManifest,
  pin: string,
  index: ExportOriginalIndex,
  signal: AbortSignal,
  accept?: (entry: ExportOriginalIndex['files'][number], bytes: Uint8Array) => Promise<void>,
) {
  const directory = await realpath(path);
  const names: string[] = [];
  for await (const entry of await opendir(directory)) {
    check(entry.isFile() && names.length < index.files.length);
    names.push(entry.name);
  }
  let offset = 0,
    ordinal = 0;
  let header: ReturnType<typeof parseSourceExportDownloadHeader> | undefined;
  for (const name of names.sort()) {
    signal.throwIfAborted();
    check(
      name ===
        'crest_originals_' +
          root.exportJobId.replaceAll('-', '') +
          '_' +
          String(++ordinal).padStart(6, '0') +
          '.zip',
    );
    const data = await readBoundedLocalFile(directory, name, originalBatchMaximum);
    try {
      const members = readOriginalBatch(data);
      check(members['original_batch.json'] && members['original_batch.json'].length < 131072);
      const info = verifiedJson(Buffer.from(members['original_batch.json']));
      check(
        exact(info, [
          'schemaVersion',
          'profile',
          'header',
          'inventorySha256',
          'batch',
          'batchCount',
          'originalCount',
          'pendingCount',
          'files',
          'completePortableExport',
          'completeBackup',
        ]),
      );
      check(
        info.schemaVersion === 1 &&
          info.profile === 'crest.source-export-original-batch.v1' &&
          info.inventorySha256 === root.inventorySha256 &&
          info.batch === ordinal &&
          info.batchCount === names.length &&
          info.originalCount === root.availableOriginals &&
          info.pendingCount === root.pendingOriginals,
      );
      check(
        info.completePortableExport === false &&
          info.completeBackup === false &&
          Array.isArray(info.files) &&
          info.files.length > 0 &&
          info.files.length + 1 === Object.keys(members).length,
      );
      const bound = parseSourceExportDownloadHeader(
        info.header,
        root.businessId,
        root.exportJobId,
        root.generationId,
      );
      check(
        bound.manifestSha256 === pin &&
          bound.appReleaseId === root.appReleaseId &&
          bound.sourceSchemaVersion === root.sourceSchemaVersion &&
          (!header || isDeepStrictEqual(header, bound)),
      );
      header = bound;
      for (const record of info.files) {
        const expected = index.files[offset++];
        check(expected && isDeepStrictEqual(expected, record));
        const bytes = members[expected.path];
        check(bytes && bytes.length === expected.byteSize && fileDigest(bytes) === expected.sha256);
        await accept?.(expected, bytes);
      }
    } finally {
      data.fill(0);
    }
  }
  check(offset === index.files.length);
  return offset;
}
