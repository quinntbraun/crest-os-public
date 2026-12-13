import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import type { StatementSync } from 'node:sqlite';
import { open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { VolumeManifest } from '../../export/volume-manifest.ts';
import type { VolumeControls } from '../../export/volume-controls.ts';
import type { VolumeReceiver } from '../verify-portable-volumes.ts';
import type { CurrentAttachment } from '../../security/current-attachment-inventory.ts';
import { checkDates, dateAt, requireHandoff, columnValue, cents } from './model.ts';
import type { Dates, Row } from './model.ts';
import { selectedColumns, financialOriginal, evidenceSources } from './sources.ts';

const quote = (name: string) => {
  requireHandoff(/^[a-z][a-z0-9_]{0,62}$/.test(name));
  return '"' + name + '"';
};
type Source = Readonly<{
  source: string;
  columns: readonly string[];
  keys: readonly string[];
  types: Readonly<Record<string, string>>;
}>;
export type Books = Readonly<{
  dates: Dates;
  root: VolumeManifest;
  controls: VolumeControls;
  sources: ReadonlyMap<string, Source>;
  inventory: readonly CurrentAttachment[];
  query: (sql: string, ...args: string[]) => IterableIterator<Row>;
  dated: (sql: string) => IterableIterator<Row>;
  count: (sql: string, ...args: string[]) => number;
  evidence: (table: string) => Iterable<Row>;
}>;
function* rows(statement: StatementSync, args: string[]): IterableIterator<Row> {
  for (const row of statement.iterate(...args)) {
    const result: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(row)) {
      requireHandoff(typeof value === 'string' || value === null, 'HANDOFF_TEXT_REQUIRED');
      result[key] = value;
    }
    yield result;
  }
}

// A disposable sort index for one already owner-authorized snapshot. SQLite
// has no access to the Crest database. Values are bound, never parsed as SQL.
// Keep even 64-bit cents as strings. Totals use BigInt at every step.
export async function createHandoffStage(
  folder: string,
  dates: Dates,
  original: VolumeReceiver['original'],
  signal: AbortSignal,
) {
  const path = join(folder, 'private-index.sqlite');
  const file = await open(path, 'wx', 0o600);
  await file.close();
  const db = new DatabaseSync(path, { allowExtension: false, enableDoubleQuotedStringLiterals: false });
  const sources = new Map<string, Source>();
  let manifest: VolumeManifest | undefined, controls: VolumeControls | undefined;
  let inventory: readonly CurrentAttachment[] | undefined;
  let insert: StatementSync | undefined;
  const close = async () => {
    try {
      db.close();
    } finally {
      await unlink(path);
    }
  };
  const receiver: VolumeReceiver = {
    begin(root, chart) {
      requireHandoff(!manifest);
      checkDates(dates, root);
      manifest = root;
      controls = chart;
      db.exec(
        'PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA journal_mode=MEMORY; PRAGMA cache_size=-65536; BEGIN',
      );
      const local = dateAt(root.timezone);
      db.function('business_day', { deterministic: true }, (at) => {
        if (at === null) return null;
        requireHandoff(typeof at === 'string');
        return local(at);
      });
      db.function('subtract_cents', { deterministic: true }, (x, y) => (cents(x) - cents(y)).toString());
      db.aggregate('add_cents', {
        start: '0',
        step: (prior, amount) => (cents(prior) + cents(amount)).toString(),
      });
    },
    batch(table, batch, first) {
      const columns = selectedColumns(table.source, table.columns);
      if (!columns) return;
      const name = table.source.split('.')[1]!;
      if (first) {
        requireHandoff(
          !sources.has(name) &&
            columns.every((c) => table.columns.includes(c)) &&
            table.primaryKey.every((k) => columns.includes(k)),
        );
        const fields = columns.map((c) => quote(c) + ' TEXT').join(',');
        db.exec(
          'CREATE TABLE ' +
            quote(name) +
            ' (' +
            fields +
            ', PRIMARY KEY(' +
            table.primaryKey.map(quote).join(',') +
            ')) STRICT, WITHOUT ROWID',
        );
        sources.set(name, { source: table.source, columns, keys: table.primaryKey, types: table.types });
        insert = db.prepare(
          'INSERT INTO ' + quote(name) + ' VALUES (' + columns.map(() => '?').join(',') + ')',
        );
      }
      requireHandoff(insert && sources.has(name));
      for (const row of batch) {
        if (name === 'audit_events' && !financialAudit(row)) continue;
        if (
          name === 'operations' &&
          row.command_type !== 'finance.supplier_draft.cancel' &&
          row.command_type !== 'owner.cost.review' &&
          row.command_type !== 'finance.books.post' &&
          row.command_type !== 'finance.books.retire'
        )
          continue;
        insert.run(...columns.map((key) => columnValue(row, key)));
      }
    },
    inventory(files) {
      requireHandoff(!inventory);
      inventory = files.filter((f) => financialOriginal(f.kind));
    },
    original,
  };
  function committed(): Books {
    signal.throwIfAborted();
    requireHandoff(manifest && controls && inventory);
    const booksEnabled = manifest.sourceSchemaVersion >= 181;
    for (const name of evidenceSources) {
      const since =
        name.startsWith('statement_csv_') ? 184 : name === 'legacy_settlements'
          ? 183
          : name === 'deposit_check_items'
            ? 182
            : name === 'book_adjustments'
              ? 181
              : 178;
      requireHandoff(sources.has(name) === manifest.sourceSchemaVersion >= since);
    }
    if (!sources.has('legacy_settlements'))
      db.exec(
        'CREATE TEMP VIEW legacy_settlements(id,request,review,root_id) AS SELECT NULL,NULL,NULL,NULL WHERE 0',
      );
    if (sources.has('deposit_check_items'))
      db.exec('CREATE INDEX check_payment ON financial_events(payment_id) WHERE payment_id IS NOT NULL');
    db.exec('COMMIT');
    // Earlier registered editions have no book adjustments. Keep the SQL
    // projections common without adding a fabricated file to their evidence.
    if (!booksEnabled)
      db.exec(`CREATE TEMP VIEW book_adjustments (id,event_id,kind,request,review,effective_on,cents)
     AS SELECT NULL,NULL,NULL,NULL,NULL,NULL,NULL WHERE 0`);
    else db.exec('CREATE UNIQUE INDEX book_event ON book_adjustments(event_id)');
    for (const [table, fields] of indexes) {
      signal.throwIfAborted();
      db.exec(
        'CREATE INDEX ' +
          quote(table + '_' + fields[0]) +
          ' ON ' +
          quote(table) +
          ' (' +
          fields.map(quote).join(',') +
          ')',
      );
    }
    db.exec('ANALYZE; PRAGMA query_only=ON');
    const query = (sql: string, ...args: string[]) => rows(db.prepare(sql), args);
    function dated(sql: string) {
      const args: string[] = [];
      const bound = sql.replace(/:(from|through|asOf)\b/g, (_, key: keyof Dates) => {
        args.push(dates[key]);
        return '?';
      });
      return query(bound, ...args);
    }
    function count(sql: string, ...args: string[]) {
      const n = db.prepare('SELECT count(*) n FROM (' + sql + ')').get(...args)?.n;
      requireHandoff(typeof n === 'number' && Number.isSafeInteger(n) && n >= 0);
      return n;
    }
    function evidence(table: string) {
      const source = sources.get(table);
      requireHandoff(source);
      return query('SELECT * FROM ' + quote(table) + ' ORDER BY ' + source.keys.map(quote).join(','));
    }
    return { dates, root: manifest, controls, sources, inventory, query, dated, count, evidence };
  }
  return { receiver, committed, close };
}
function financialAudit(row: Row) {
  const kind = columnValue(row, 'entity_kind');
  return (
    kind !== null &&
    (evidenceSources.has(kind) ||
      /^(?:finance_|account|opening_|invoice|tax_|transaction|statement|supplier|expense|payment|unclassified_|book_|legacy_contact_(?:batches|applications)|export_job|recovery|restore|backup_run)/.test(
        kind,
      ))
  );
}
const indexes: readonly [string, string[]][] = [
  ['journal_entries', ['event_id']],
  ['invoices', ['draft_id']],
  ['posted_expenses', ['expense_id']],
  ['supplier_payables', ['bill_id']],
  ['opening_posted_components', ['supplier_payable_id']],
  ['unclassified_outflow_resolutions', ['event_id']],
  ['capital_recognition_events', ['event_id']],
  ['journal_lines', ['entry_id']],
  ['journal_lines', ['account_id']],
  ['financial_events', ['group_id']],
  ['financial_events', ['effective_on']],
  ['account_versions', ['account_id', 'version']],
  ['invoice_items', ['outcome_id']],
  ['invoice_items', ['invoice_id']],
  ['invoice_draft_revisions', ['draft_id', 'revision']],
  ['expense_revisions', ['expense_id', 'revision']],
  ['supplier_bill_draft_revisions', ['bill_id', 'revision']],
  ['customer_fund_lots', ['origin_id']],
  ['accounting_period_locks', ['period_id', 'generation']],
  ['statement_reconciliations', ['statement_id']],
  ['travel_legs', ['replaces_id']],
  ['mileage_evidence', ['leg_id']],
  ['mileage_evidence', ['replaces_id']],
  ['leg_job_allocations', ['evidence_id']],
  ['opening_posted_components', ['source_id']],
  ['money_movements', ['event_id']],
  ['unclassified_payable_resolutions', ['event_id']],
  ['capital_recognition_events', ['origin_id']],
  ['clearing_decisions', ['event_id']],
];
