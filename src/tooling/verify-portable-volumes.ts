import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { readClosingBaseCsv, currentSourceCsvScalarFormat } from '../security/current-business-source-csv.ts';
import { compareSourceKeys } from '../security/current-business-source.ts';
import { volumeInventory } from '../security/business-source-stream.ts';
import type { VolumeManifest } from '../export/volume-manifest.ts';
import type { VolumeControls } from '../export/volume-controls.ts';
import type { CurrentAttachment } from '../security/current-attachment-inventory.ts';
import type { BusinessStreamRow, StreamTable } from '../security/business-source-stream.ts';
import { createAttachmentProjection } from '../security/current-attachment-inventory.ts';
import { createArchiveReplay } from '../security/source-volume-replay.ts';
import { createExportOriginalIndex } from '../security/source-export-original-index.ts';
import { volumeJson } from '../security/source-volume-records.ts';
import type { VolumeTable, PortablePiece } from '../security/source-volume-records.ts';
import { createVolumeLedger, volumeControls } from '../export/volume-controls.ts';
import { openVolumeDirectory, verifiedJson } from './volume-directory.ts';
import { checkVolumeOriginals } from './volume-originals.ts';
import { neutralVolumeImport } from './neutral-volume-import.ts';
import { readIdentityTables } from './volume-identity-tables.ts';

function check(value: unknown): asserts value {
  if (!value) throw Error('PORTABLE_SOURCE_VERIFICATION_REQUIRED');
}
// Local consumers can stage bounded batches without reopening or trusting the input
// directory a second time. Nothing staged is publishable until verification returns.
export type VolumeReceiver = Readonly<{
  begin(root: VolumeManifest, controls: VolumeControls): void;
  batch(table: StreamTable, rows: readonly BusinessStreamRow[], first: boolean): void;
  inventory(files: readonly CurrentAttachment[]): void;
  original: NonNullable<Parameters<typeof checkVolumeOriginals>[5]>;
}>;
type Options = Readonly<{
  stage?: VolumeReceiver;
  records: string;
  manifestSha256: string;
  originals?: string;
  sql?: (sql: string) => Promise<void>;
}>;
function text(bytes: Buffer) {
  const value = bytes.toString('utf8');
  check(Buffer.from(value).equals(bytes));
  return value;
}

export async function verifyPortableVolumes(options: Options, signal: AbortSignal) {
  const source = await openVolumeDirectory(options.records, options.manifestSha256, signal);
  const root = source.manifest;
  const expectedTables = volumeInventory(root.sourceSchemaVersion);
  const binding = {
    businessId: root.businessId,
    observedAt: root.observedAt,
    snapshotToken: root.snapshotToken,
  };
  const controls = volumeControls(
    verifiedJson(await source.read('account_controls.json')),
    binding.snapshotToken,
    root.sourceSchemaVersion,
  );
  check(
    root.debitCents === controls.debitCents &&
      root.creditCents === controls.creditCents &&
      root.lines === controls.lines &&
      root.entries === controls.entries &&
      root.currency === controls.business.currency &&
      root.timezone === controls.business.timezone,
  );
  const ledger = createVolumeLedger(controls),
    attachments = createAttachmentProjection(root.sourceSchemaVersion),
    replay = createArchiveReplay(root.sourceSchemaVersion, root.businessId);
  const dictionary = verifiedJson(await source.read('source_dictionary.json'));
  check(
    exact(dictionary, [
      'schemaVersion',
      'businessId',
      'snapshotToken',
      'observedAt',
      'scalarFormat',
      'tables',
      'supplementary',
      'sheets',
    ]) && dictionary.schemaVersion === 1,
  );
  check(
    Object.entries(binding).every(([k, v]) => dictionary[k] === v) &&
      dictionary.scalarFormat === currentSourceCsvScalarFormat,
  );
  check(
    Array.isArray(dictionary.tables) &&
      dictionary.tables.length === expectedTables.length &&
      Array.isArray(dictionary.supplementary) &&
      Array.isArray(dictionary.sheets),
  );
  const importer = options.sql ? await neutralVolumeImport(root, options.sql) : undefined;
  let records = 0;
  options.stage?.begin(root, controls);
  const tables = new Map<string, VolumeTable>();
  for (const [index, entry] of expectedTables.entries()) {
    const table = dictionary.tables[index] as VolumeTable;
    check(
      exact(table, ['source', 'columns', 'types', 'primaryKey', 'records', 'files']) &&
        entry.source === table.source &&
        isDeepStrictEqual(entry.columns, table.columns),
    );
    check(
      exact(table.types, table.columns) &&
        Object.values(table.types).every((v) => typeof v === 'string') &&
        Array.isArray(table.primaryKey) &&
        table.primaryKey.length > 0 &&
        table.primaryKey.length <= 16 &&
        table.primaryKey.every((k) => table.columns.includes(k)) &&
        new Set(table.primaryKey).size === table.primaryKey.length,
    );
    check(
      !tables.has(table.source) &&
        Number.isSafeInteger(table.records) &&
        table.records >= 0 &&
        Array.isArray(table.files) &&
        table.files.length > 0,
    );
    const metadata: StreamTable = {
      schemaVersion: 1,
      ...binding,
      source: entry.source,
      columns: entry.columns,
      types: table.types,
      primaryKey: table.primaryKey,
      recordCount: String(table.records),
    };
    let offset = 0,
      prior: string[] | null = null;
    for (const [i, file] of (table.files as VolumeTable['files']).entries()) {
      signal.throwIfAborted();
      const base = entry.source.replace('.', '_') + '_' + String(i + 1).padStart(6, '0');
      check(
        exact(file, ['firstRow', 'records', 'data', 'escapes']) &&
          file.firstRow === offset + 1 &&
          Number.isSafeInteger(file.records),
      );
      check(
        file.records >= 0 &&
          file.records <= 10000 &&
          (file.records > 0 || (table.files.length === 1 && table.records === 0)),
      );
      check(
        file.data.name === base + '.csv' &&
          (file.escapes === null || file.escapes.name === base + '_escapes.json'),
      );
      const data = await source.piece(file.data);
      const escapes = file.escapes ? verifiedJson(await source.piece(file.escapes)) : [];
      check(Array.isArray(escapes));
      const rows = readClosingBaseCsv(text(data), table.columns, escapes);
      check(rows.length === file.records);
      for (const row of rows) {
        check((table.source === 'crest.businesses' ? row.id : row.business_id) === root.businessId);
        const key = table.primaryKey.map((field) => row[field]);
        check(
          key.every((part) => typeof part === 'string') &&
            (prior === null || compareSourceKeys(prior, key) < 0),
        );
        prior = key;
      }
      const complete = i + 1 === table.files.length;
      ledger.batch(table.source, rows);
      attachments.batch(table.source, rows, complete);
      replay.batch({ table: metadata, rows, offset, complete });
      await importer?.batch(table, rows, i === 0, complete);
      options.stage?.batch(metadata, rows, i === 0);
      offset += rows.length;
    }
    check(offset === table.records);
    tables.set(table.source, table);
    records += table.records;
  }
  check(root.recordCount === records);
  ledger.verify();
  check((await replay.finish(binding, signal)) === root.validation);
  const inventory = attachments.finish(binding),
    bytes = await source.read('attachment_inventory.json');
  check(
    inventory.availableCount === root.availableOriginals &&
      inventory.pendingCount === root.pendingOriginals &&
      bytes.equals(volumeJson(inventory)),
  );
  const originals = createExportOriginalIndex(inventory, bytes);
  const supplementary = new Map<string, Buffer>(),
    workbooks = new Set<string>();
  let retained = 0;
  for (const entry of dictionary.supplementary as PortablePiece[]) {
    const file = await source.piece(entry);
    if (/^(controls|business_[0-9]{5})\.xlsx$/.test(entry.name)) {
      check(!workbooks.has(entry.name) && file.readUInt32LE() === 0x04034b50);
      workbooks.add(entry.name);
    } else if (!['readme.txt', 'account_controls.json'].includes(entry.name)) {
      retained += file.length;
      check(!supplementary.has(entry.name) && retained <= 134217728);
      supplementary.set(entry.name, file);
    }
  }
  check(workbooks.has('controls.xlsx') && workbooks.size >= 2);
  const coverage = new Map<string, number>();
  for (const item of dictionary.sheets) {
    check(
      exact(item, ['workbook', 'sheet', 'source', 'firstRow', 'records']) &&
        typeof item.workbook === 'string' &&
        workbooks.has(item.workbook) &&
        typeof item.source === 'string' &&
        tables.has(item.source) &&
        typeof item.records === 'number' &&
        Number.isSafeInteger(item.records) &&
        item.records >= 0,
    );
    const count = coverage.get(item.source) ?? 0;
    check(item.firstRow === 1 + count);
    coverage.set(item.source, count + item.records);
  }
  check(coverage.has('crest.journal_lines') && coverage.has('crest.customers'));
  for (const [name, count] of coverage) check(count === tables.get(name)!.records);
  const identityTables = readIdentityTables(supplementary, root);
  for (const table of identityTables) await importer?.batch(table, table.rows, true, true);
  source.complete();
  signal.throwIfAborted();
  options.stage?.inventory(inventory.attachments);
  const checkedOriginals = options.originals
    ? await checkVolumeOriginals(
        options.originals,
        root,
        options.manifestSha256,
        originals,
        signal,
        options.stage?.original,
      )
    : 0;
  await importer?.finish(controls);
  return Object.freeze({
    verified: true,
    sourceSchemaVersion: root.sourceSchemaVersion,
    tables: tables.size,
    records,
    supplementalTables: identityTables.length,
    workbooks: workbooks.size,
    declaredReferences: controls.foreignKeys.length,
    balancedLines: root.lines,
    availableOriginals: inventory.availableCount,
    verifiedOriginals: checkedOriginals,
    pendingOriginals: inventory.pendingCount,
    importScriptWritten: !!importer,
    neutralImportExecuted: false,
    completeBackup: false,
  });
}
