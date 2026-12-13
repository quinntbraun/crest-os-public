import { volumeInventory } from '../export/volume-tables.ts';
export { volumeInventory, operationalStreamInventory } from '../export/volume-tables.ts';
import { isVolumeEdition, type VolumeEdition } from '../export/volume-edition.ts';
import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { ownerBusinessSourceInventory } from '../bookkeeping/owner-source-columns.ts';
import {
  customerUuid,
  customerInstant,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { compareSourceKeys } from './current-business-source.ts';

export type BusinessStreamRow = Readonly<Record<string, string | null>>;
export type StreamTable = Readonly<{
  schemaVersion: 1;
  businessId: string;
  source: string;
  snapshotToken: string;
  observedAt: string;
  columns: readonly string[];
  types: Readonly<Record<string, string>>;
  primaryKey: readonly string[];
  recordCount: string;
}>;
export type BusinessBatch = Readonly<{
  table: StreamTable;
  rows: readonly BusinessStreamRow[];
  offset: number;
  complete: boolean;
}>;
type Query = (sql: string, parameters: unknown[]) => Promise<readonly unknown[]>;
const open = 'SELECT crest_commands.open_business_source_rows($1::uuid,$2::text,$3::text) AS table';
const large = new Set([
  'crest_private.export_job_snapshots',
  'crest_private.export_job_completions',
  'crest.accounting_period_closes',
  'crest.unclassified_inflow_returns',
  'crest.clearing_decisions',
  'crest.book_adjustments',
]);
function check(value: unknown): asserts value {
  if (!value) throw Error('BUSINESS_STREAM_INTEGRITY_REQUIRED');
}

function metadata(
  reply: readonly unknown[],
  businessId: string,
  expected: { source: string; columns: readonly string[] },
  first: StreamTable | null,
) {
  check(reply.length === 1 && exact(reply[0], ['table']));
  const t = reply[0].table;
  check(
    exact(t, [
      'schemaVersion',
      'businessId',
      'source',
      'snapshotToken',
      'observedAt',
      'columns',
      'types',
      'primaryKey',
      'recordCount',
    ]) &&
      t.schemaVersion === 1 &&
      t.businessId === businessId &&
      t.source === expected.source &&
      typeof t.recordCount === 'string' &&
      /^(0|[1-9][0-9]{0,14})$/.test(t.recordCount) &&
      typeof t.snapshotToken === 'string' &&
      /^[a-f0-9]{64}$/.test(t.snapshotToken) &&
      customerInstant(t.observedAt) &&
      (!first || (first.snapshotToken === t.snapshotToken && first.observedAt === t.observedAt)) &&
      isDeepStrictEqual(t.columns, expected.columns),
  );
  const types = t.types;
  check(exact(types, expected.columns) && expected.columns.every((k) => typeof types[k] === 'string'));
  check(
    Array.isArray(t.primaryKey) &&
      t.primaryKey.length >= 1 &&
      t.primaryKey.length <= 16 &&
      new Set(t.primaryKey).size === t.primaryKey.length &&
      t.primaryKey.every((k) => expected.columns.includes(k)),
  );
  return Object.freeze({
    ...t,
    columns: expected.columns,
    types: Object.freeze(types),
    primaryKey: Object.freeze(t.primaryKey),
  }) as StreamTable;
}

// The caller pins one read-only REPEATABLE READ connection. No dynamic source
// identifier is interpolated in the client. The server returns a fixed-name,
// non-holdable cursor and an independent snapshot count for each relation.
// Consumers can spool batches without retaining an entire company's history.
export async function* businessSourceStream(
  businessId: string,
  query: Query,
  signal: AbortSignal,
  schema: 177 | VolumeEdition = 177,
): AsyncGenerator<BusinessBatch> {
  check(customerUuid(businessId));
  let first: StreamTable | null = null;
  const inventory = isVolumeEdition(schema) ? volumeInventory(schema) : ownerBusinessSourceInventory;
  for (const descriptor of inventory) {
    signal.throwIfAborted();
    const reply = await query(open, [businessId, descriptor.source, first?.snapshotToken ?? null]);
    const table: StreamTable = metadata(reply, businessId, descriptor, first);
    first ??= table;
    const size = large.has(table.source) ? 1 : 100;
    let prior: string[] | null = null,
      offset = 0;
    const count = Number(table.recordCount);
    try {
      do {
        signal.throwIfAborted();
        const result = await query(
          size === 1
            ? 'FETCH FORWARD 1 FROM crest_business_rows'
            : 'FETCH FORWARD 100 FROM crest_business_rows',
          [],
        );
        check(result.length === Math.min(size, count - offset));
        const rows: BusinessStreamRow[] = [];
        for (const item of result) {
          check(exact(item, ['record']));
          const row = item.record;
          check(exact(row, table.columns));
          for (const column of table.columns) {
            const value = row[column];
            check(
              value === null ||
                (typeof value === 'string' && !value.includes('\0') && !/[\uD800-\uDFFF]/u.test(value)),
            );
          }
          check((table.source === 'crest.businesses' ? row.id : row.business_id) === businessId);
          const key = table.primaryKey.map((column) => row[column]);
          check(
            key.every((part) => typeof part === 'string') &&
              (prior === null || compareSourceKeys(prior, key) < 0),
          );
          prior = key;
          rows.push(Object.freeze(row) as BusinessStreamRow);
        }
        const complete = offset + rows.length === count;
        if (complete && rows.length === size)
          check((await query('FETCH FORWARD 1 FROM crest_business_rows', [])).length === 0);
        signal.throwIfAborted();
        yield Object.freeze({ table, offset, rows: Object.freeze(rows), complete });
        offset += rows.length;
      } while (offset < count);
    } finally {
      if (!signal.aborted) await query('CLOSE crest_business_rows', []);
    }
  }
}
