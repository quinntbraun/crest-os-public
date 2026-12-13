import { statementFileHistory } from '../bookkeeping/statement-csv-history.ts';
import {legacySettlementHistory} from '../bookkeeping/legacy-history.ts';
import { settlementHistoryInventory } from '../bookkeeping/settlement-source-columns.ts';
import { physicalMoneyHistory } from '../bookkeeping/physical-money-history.ts';
import { physicalHistoryInventory } from '../bookkeeping/physical-source-columns.ts';
import { reviewedBookHistory } from '../bookkeeping/reviewed-book-history.ts';
import { reviewedHistoryInventory } from '../bookkeeping/book-source-columns.ts';
import { includesFieldRecords } from '../export/volume-edition.ts';
import { fieldHistory } from '../operations/field-history.ts';
import type { VolumeEdition } from '../export/volume-edition.ts';
import { ownerBusinessSourceInventory } from '../bookkeeping/owner-source-columns.ts';
import { verifyBusinessHistory } from '../bookkeeping/business-history.ts';
import type { BusinessBatch, BusinessStreamRow } from './business-source-stream.ts';
import type { CurrentBusinessRows } from './current-business-source.ts';

// Preserve the v177 semantic replay for its entire reviewed envelope. Source
// streaming, FK reconstruction and v178 entry/account controls are independent
// of this in-memory diagnostic and apply to every size of export.
export function createArchiveReplay(edition: VolumeEdition, business: string) {
  const field = includesFieldRecords(edition) ? fieldHistory(business) : null;
  const csv=edition===184?statementFileHistory(business):null;
  const settlement=edition===183||edition===184;
  const physical = settlement||edition === 182;
  const payments=settlement?legacySettlementHistory(business):null;
  const custody = physical ? physicalMoneyHistory(business) : null;
  const books = physical || edition === 181 ? reviewedBookHistory(business) : null;
  const inventory = settlement?settlementHistoryInventory:physical
    ? physicalHistoryInventory
    : books
      ? reviewedHistoryInventory
      : ownerBusinessSourceInventory;
  const descriptors = new Map(inventory.map((item) => [item.source, item]));
  const collected = new Map<string, { meta: BusinessBatch['table']; rows: BusinessStreamRow[] }>();
  let size = 0,
    recordCount = 0,
    overflow = false;
  return {
    batch({ table, rows }: BusinessBatch) {
      csv?.batch(table.source,rows);
      field?.batch(table.source, rows);
      books?.batch(table.source, rows);
      custody?.batch(table.source, rows);
      payments?.batch(table.source,rows);
      const expected = descriptors.get(table.source);
      if (overflow || !expected) return;
      let item = collected.get(table.source);
      if (!item) {
        item = { meta: table, rows: [] };
        collected.set(table.source, item);
      }
      for (const row of rows) {
        const projected =
          expected.columns.length === table.columns.length
            ? row
            : Object.fromEntries(expected.columns.map((key) => [key, row[key]!]));
        size += Buffer.byteLength(JSON.stringify(projected));
        if (size > 33554432 || ++recordCount > 100000) {
          collected.clear();
          overflow = true;
          return;
        }
        item.rows.push(projected);
      }
    },
    async finish(
      binding: Pick<CurrentBusinessRows, 'businessId' | 'snapshotToken' | 'observedAt'>,
      signal: AbortSignal,
    ) {
      csv?.finish();
      field?.finish();
      books?.finish();
      custody?.finish();
      payments?.finish();
      if (overflow) return 'entry_and_account_controls' as const;
      const sources = inventory.map(({ source, columns }) => {
        const item = collected.get(source);
        if (!item) throw Error('SOURCE_EXPORT_REPLAY_REQUIRED');
        const types = Object.fromEntries(columns.map((key) => [key, item.meta.types[key]!]));
        return { source, columns, types, primaryKey: item.meta.primaryKey, rows: item.rows };
      });
      await verifyBusinessHistory(
        {
          schemaVersion: 1,
          profile: settlement?'crest.settlement-close-business.v1':physical
            ? 'crest.physical-money-business.v1'
            : books
              ? 'crest.reviewed-books-business.v1'
              : 'crest.owner-operations-business.v1',
          ...binding,
          sources,
          recordCount,
          completePortableExport: false,
          completeBackup: false,
        },
        () => signal.throwIfAborted(),
      );
      collected.clear();
      return 'entry_account_and_history_replay' as const;
    },
  };
}
