import { settlementHistoryInventory } from './settlement-source-columns.ts';
import { physicalHistoryInventory } from './physical-source-columns.ts';
import {reviewedHistoryInventory} from './book-source-columns.ts';
import { ownerBusinessSourceInventory } from './owner-source-columns.ts';
import { isDeepStrictEqual } from 'node:util';
import { customerUuid, customerInstant } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { unclassifiedBusinessSourceInventory } from './unclassified-source-columns.ts';

type Source = CurrentBusinessRows['sources'][number];
type Row = Source['rows'][number];
const contextKey = Symbol('unclassified-source-schema');
type Context = Readonly<{ capture: CurrentBusinessRows }>;
type ContextSource = Source & { [contextKey]?: Context };
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_SOURCE_CONTEXT_REQUIRED');
}

// Retain the complete successor alongside legacy column views. No financial
// event, journal line, movement or operation is removed from those views.
export function retainUnclassifiedSourceContext(
  input: CurrentBusinessRows,
  inventory: readonly Readonly<{ source: string; columns: readonly string[] }>[],
): CurrentBusinessRows {
  const expected =
    input.profile === 'crest.settlement-close-business.v1' ? settlementHistoryInventory : input.profile === 'crest.physical-money-business.v1' ? physicalHistoryInventory : input.profile === 'crest.reviewed-books-business.v1' ? reviewedHistoryInventory : input.profile === 'crest.owner-operations-business.v1'
      ? ownerBusinessSourceInventory
      : input.profile === 'crest.unclassified-business-candidate.v1'
        ? unclassifiedBusinessSourceInventory
        : undefined;
  require(
    expected &&
      customerUuid(input.businessId) &&
      customerInstant(input.observedAt) &&
      input.sources.length === expected.length,
  );
  const capture = structuredClone(input),
    byName = new Map(capture.sources.map((source) => [source.source, source]));
  require(byName.size === capture.sources.length);
  let count = 0,
    bytes = 0;
  for (const descriptor of expected) {
    const source = byName.get(descriptor.source);
    require(
      source &&
        isDeepStrictEqual(source.columns, descriptor.columns) &&
        isDeepStrictEqual(Object.keys(source.types).sort(), [...source.columns].sort()) &&
        source.primaryKey.length > 0 &&
        source.primaryKey.every((column) => source.columns.includes(column)),
    );
    for (const row of source.rows) {
      require(
        (source.source === 'crest.businesses' ? row.id : row.business_id) === capture.businessId &&
          isDeepStrictEqual(Object.keys(row).sort(), [...source.columns].sort()) &&
          Object.values(row).every(
            (value) =>
              value === null ||
              (typeof value === 'string' &&
                !value.includes('\0') &&
                Buffer.from(value).toString('utf8') === value),
          ),
      );
      count++;
      bytes += Buffer.byteLength(JSON.stringify(row));
      require(count <= 100000 && bytes <= 33554432);
      Object.freeze(row);
    }
    Object.freeze(source.rows);
    Object.freeze(source.columns);
    Object.freeze(source.types);
    Object.freeze(source.primaryKey);
    Object.freeze(source);
  }
  require(count === capture.recordCount);
  Object.freeze(capture.sources);
  Object.freeze(capture);
  const context = Object.freeze({ capture }),
    sources = inventory.map((descriptor) => {
      const full = byName.get(descriptor.source);
      require(full && descriptor.columns.every((column) => full.columns.includes(column)));
      return Object.freeze({
        source: full.source,
        columns: Object.freeze([...descriptor.columns]),
        types: Object.freeze(
          Object.fromEntries(descriptor.columns.map((column) => [column, full.types[column]!])),
        ),
        primaryKey: full.primaryKey,
        rows: Object.freeze(
          full.rows.map((row) =>
            Object.freeze(Object.fromEntries(descriptor.columns.map((column) => [column, row[column]!]))),
          ),
        ),
        [contextKey]: context,
      });
    });
  return Object.freeze({
    ...capture,
    profile: 'crest.current-business-rows.v25',
    sources: Object.freeze(sources),
    recordCount: sources.reduce((sum, source) => sum + source.rows.length, 0),
  });
}

export function unclassifiedSourceContext(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'>,
): CurrentBusinessRows | undefined {
  const contexts = capture.sources
    .map((source) => (source as ContextSource)[contextKey])
    .filter((value) => value !== undefined);
  if (!contexts.length) return undefined;
  const context = contexts[0]!;
  require(contexts.every((value) => value === context) && context.capture.businessId === capture.businessId);
  return context.capture;
}

// Only retained inputs reach this index. Both the container and its rows are
// frozen above. The cache cannot extend the life of an export or change it.
const retainedRows = new WeakMap<Source, ReadonlyMap<string, Row>>();

export function unclassifiedSourceRow(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'>,
  name: string,
  projected: Row,
): Readonly<{ source: Source; row: Row }> | undefined {
  const full = unclassifiedSourceContext(capture);
  if (!full) return undefined;
  const source = full.sources.find((source) => source.source === name);
  require(source);
  let rows = retainedRows.get(source);
  if (!rows) {
    const items = new Map<string, Row>();
    for (const row of source.rows) {
      require(typeof row.id === 'string' && !items.has(row.id));
      items.set(row.id, row);
    }
    rows = items;
    retainedRows.set(source, items);
  }
  require(typeof projected.id === 'string');
  const row = rows.get(projected.id);
  require(
    row && Object.keys(projected).every((key) => Object.hasOwn(row, key) && row[key] === projected[key]),
  );
  return Object.freeze({ source, row });
}
