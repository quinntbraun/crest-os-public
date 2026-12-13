import 'server-only';
import { randomUUID } from 'node:crypto';
import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { volumeSourceProfile } from '../tooling/volume-history.ts';
import type { VolumeEdition } from '../export/volume-edition.ts';
import { createVolumeWriter, fileDigest } from '../export/portability-zip.ts';
import { volumeControls, createVolumeLedger } from '../export/volume-controls.ts';
import { createBusinessWorkbooks } from '../export/business-workbooks.ts';
import { businessSourceStream, volumeInventory } from './business-source-stream.ts';
import { createAttachmentProjection } from './current-attachment-inventory.ts';
import { createExportOriginalIndex } from './source-export-original-index.ts';
import { createArchiveReplay } from './source-volume-replay.ts';
import { createVolumeRecords, volumeJson, writePortablePiece } from './source-volume-records.ts';
import type { PortablePiece } from './source-volume-records.ts';
import { createSourceVolumeSpool } from './source-volume-spool.ts';
import {
  captureCurrentIdentitySource,
  formatCurrentIdentitySource,
} from './current-business-identity-source.ts';
import {
  captureCurrentSessionSource,
  formatCurrentSessionSource,
} from './current-business-session-source.ts';
import {
  captureCurrentProviderSource,
  formatCurrentProviderSource,
} from './current-business-provider-source.ts';
import { currentSourceCsvScalarFormat } from './current-business-source-csv.ts';

type Query = (sql: string, params: unknown[]) => Promise<unknown[]>;
function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_VOLUME_CAPTURE_REQUIRED');
}
const readme = [
  'Crest OS  |  Business records',
  '',
  'Keep source_manifest.json with all numbered ZIP volumes. Extract to an empty private directory.',
  'Start with controls.xlsx. Its sheet index locates each numbered workbook and source row.',
  'Use the accompanying offline verifier before importing. Save the original files separately.',
  'Each volume is independently readable. If a member ends in .partNNN, concatenate those bytes',
  'in ascending order before opening that file. Never concatenate separate CSV files with their headers.',
  '',
  'Business tables are in primary-key order. Every CSV repeats its header. Each escape map uses',
  '1-based data row numbers within that CSV. IVs, keys, passwords and active credentials are excluded.',
  currentSourceCsvScalarFormat,
  'Text and identifiers retain exact spelling. Currency columns ending in cents are integer US cents.',
  'Bank activity, postings, appointments and job completion can have different dates. Preserve time zones.',
  'The reference history in the review records is nonposting. Receipt status and posting are different.',
  '',
  'The source snapshot includes only the named business and approved identity, session and provider fields.',
  'Key IDs and object paths are provenance. Credentials, signed storage links and login tokens are excluded.',
  'An attachment marked reserved has no confirmed original. Original upload names were not retained by',
  'these sources. Use the relative paths, byte lengths and SHA-256 values in attachment_inventory.json.',
  'Treat every file as private. These records alone cannot restore the running system.',
  '',
].join('\r\n');

export async function captureSourceVolumes(
  businessId: string,
  appReleaseId: string,
  exportJobId: string,
  query: Query,
  signal: AbortSignal,
  expectedEdition?: VolumeEdition,
) {
  check(customerUuid(businessId) && customerUuid(exportJobId) && /^[a-f0-9]{40}$/.test(appReleaseId));
  const active = () => signal.throwIfAborted();
  active();
  const history = await query(
    'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 185',
    [],
  );
  const sourceSchemaVersion = volumeSourceProfile(
    history as { version: string; name: string }[],
  )?.sourceSchemaVersion;
  check(sourceSchemaVersion && (expectedEdition === undefined || sourceSchemaVersion === expectedEdition));
  const spool = await createSourceVolumeSpool();
  try {
    const writer = createVolumeWriter((v, data) => spool.write(v, data, signal), signal);
    const records = createVolumeRecords(writer),
      attachments = createAttachmentProjection(sourceSchemaVersion),
      replay = createArchiveReplay(sourceSchemaVersion, businessId);
    const supplementary: PortablePiece[] = [];
    async function add(name: string, data: Uint8Array) {
      supplementary.push(await writePortablePiece(writer, name, data));
    }
    const workbooks = createBusinessWorkbooks(signal, add);
    let controls: ReturnType<typeof volumeControls> | undefined;
    let ledger: ReturnType<typeof createVolumeLedger> | undefined;
    let binding: Readonly<{ businessId: string; observedAt: string; snapshotToken: string }> | undefined;
    for await (const batch of businessSourceStream(businessId, query, signal, sourceSchemaVersion)) {
      const { table, rows, complete } = batch;
      if (!binding) {
        binding = Object.freeze({
          businessId,
          snapshotToken: table.snapshotToken,
          observedAt: table.observedAt,
        });
        const result = await query(
          'SELECT crest_commands.business_volume_controls($1::uuid,$2::text) AS controls',
          [businessId, binding.snapshotToken],
        );
        check(result.length === 1 && exact(result[0], ['controls']));
        controls = volumeControls(result[0].controls, binding.snapshotToken, sourceSchemaVersion);
        ledger = createVolumeLedger(controls);
      }
      check(ledger);
      ledger.batch(table.source, rows);
      replay.batch(batch);
      attachments.batch(table.source, rows, complete);
      await records.append(batch);
      await workbooks.batch(batch);
    }
    active();
    check(binding && controls && ledger);
    ledger.verify();
    const { tables, records: recordCount } = records.finish();
    check(tables.length === volumeInventory(sourceSchemaVersion).length);
    const validation = await replay.finish(binding, signal);
    const inventory = attachments.finish(binding),
      attachmentBytes = volumeJson(inventory);
    check(attachmentBytes.length <= 33554432);
    const originalIndex = createExportOriginalIndex(inventory, attachmentBytes);
    const sheets = await workbooks.finish(controls, tables, binding.observedAt, inventory);
    const identity = await captureCurrentIdentitySource(binding, query, active);
    const sessions = await captureCurrentSessionSource(identity, binding, query, active);
    const provider = await captureCurrentProviderSource(identity, binding, query, active);
    for (const files of [
      formatCurrentIdentitySource(identity, binding).files,
      formatCurrentSessionSource(sessions, identity, binding).files,
      formatCurrentProviderSource(provider, identity, binding).files,
    ]) {
      for (const [name, bytes] of Object.entries(files)) {
        await add(name, bytes);
      }
    }
    await add('readme.txt', Buffer.from(readme));
    await add('account_controls.json', volumeJson(controls));
    const dictionary = volumeJson({
      schemaVersion: 1,
      ...binding,
      scalarFormat: currentSourceCsvScalarFormat,
      tables,
      supplementary,
      sheets,
    });
    check(dictionary.length <= 33554432);
    await writer.add('source_dictionary.json', dictionary);
    // Keep this independently retrievable for the authenticated original
    // downloader. It must never need to unpack the entire export in memory.
    await writer.flush();
    await writer.add('attachment_inventory.json', attachmentBytes);
    const volumes = await writer.finish();
    const generationId = randomUUID();
    const manifest = volumeJson({
      schemaVersion: 1,
      profile: 'crest.portable-volumes.v1',
      sourceSchemaVersion,
      ...binding,
      exportJobId,
      generationId,
      appReleaseId,
      basis: 'all_business_history',
      currency: controls.business.currency,
      timezone: controls.business.timezone,
      validation,
      sourceCount: tables.length,
      recordCount,
      identityRecords: identity.recordCount,
      sessionRecords: sessions.recordCount,
      providerRecords: provider.recordCount,
      entries: controls.entries,
      lines: controls.lines,
      debitCents: controls.debitCents,
      creditCents: controls.creditCents,
      availableOriginals: inventory.availableCount,
      pendingOriginals: inventory.pendingCount,
      dictionarySha256: fileDigest(dictionary),
      inventorySha256: originalIndex.inventorySha256,
      volumes,
      originalBytesIncluded: false,
      completePortableExport: false,
      completeBackup: false,
    });
    check(manifest.length <= 8388608);
    active();
    return Object.freeze({
      generationId,
      observedAt: binding.observedAt,
      manifest,
      volumes,
      originalIndex,
      spool,
      async dispose() {
        manifest.fill(0);
        await spool.dispose();
      },
      toJSON(): never {
        throw Error('SOURCE_VOLUME_PRIVATE');
      },
    });
  } catch (error) {
    await spool.dispose();
    throw error;
  }
}
export type SourceVolumeCapture = Awaited<ReturnType<typeof captureSourceVolumes>>;
