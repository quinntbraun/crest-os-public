import { statementCsvSources } from '../bookkeeping/statement-csv-columns.ts';
import { settlementSources } from '../bookkeeping/settlement-source-columns.ts';
import { physicalFirst, physicalSources } from '../bookkeeping/physical-source-columns.ts';
import { fieldSources } from '../bookkeeping/field-source-columns.ts';
import { reviewedBookSources } from '../bookkeeping/book-source-columns.ts';
import { operationalBusinessInventory } from '../bookkeeping/operational-source-columns.ts';
import { isVolumeEdition, volumeCounts, type VolumeEdition } from './volume-edition.ts';

// Receipts are visited before the histories that authenticate the parent keys.
const parents = new Set(['crest.expense_revisions', 'crest.supplier_bill_draft_revisions']);
export const operationalStreamInventory = Object.freeze([
  ...operationalBusinessInventory.filter((item) => !parents.has(item.source)),
  ...operationalBusinessInventory.filter((item) => parents.has(item.source)),
]);
const withField = Object.freeze([...operationalStreamInventory, ...fieldSources]);
// Match movements before their attached evidence to avoid indexing unrelated bank records.
const evidence = withField.find((x) => x.source === 'crest.external_money_evidence')!;
const books = Object.freeze([
  ...reviewedBookSources,
  ...withField
    .filter((x) => x !== evidence)
    .flatMap((t) => (t.source === 'crest.money_movements' ? [t, evidence] : [t])),
]);
const byName = new Map([...books, ...physicalSources].map((t) => [t.source, t]));
const physical = Object.freeze([
  ...physicalFirst.map((name) => byName.get(name)!),
  ...books.filter((t) => !physicalFirst.includes(t.source)),
]);
const tables = {
  178: operationalStreamInventory,
  179: operationalStreamInventory,
  180: withField,
  181: books,
  182: physical,
  183: Object.freeze([...settlementSources,...physical]),
  184: Object.freeze([...statementCsvSources,...settlementSources,...physical]),
} as const;

export function volumeInventory(schema: VolumeEdition) {
  if (!isVolumeEdition(schema) || tables[schema].length !== volumeCounts[schema])
    throw Error('BUSINESS_STREAM_INTEGRITY_REQUIRED');
  return tables[schema];
}

const cached = new Map<VolumeEdition, ReadonlyMap<string, readonly string[]>>();
export function volumeFields(edition: VolumeEdition, name: string) {
  let columns = cached.get(edition);
  if (!columns) {
    columns = new Map(volumeInventory(edition).map((t) => [t.source, t.columns]));
    if (columns.size !== volumeCounts[edition]) throw Error('BUSINESS_STREAM_INTEGRITY_REQUIRED');
    cached.set(edition, columns);
  }
  return columns.get(name);
}
