import {statementCsv184History} from './statement-csv184-identity.ts';
import { statementCsv184RecoveryInventory } from './statement-csv184-inventory.ts';
import {settlementClose183History} from './settlement-close183-identity.ts';
import { settlementClose183RecoveryInventory } from './settlement-close183-inventory.ts';
import {physicalMoney182History} from './physical-money182-identity.ts';
import { physicalMoney182RecoveryInventory } from './physical-money182-inventory.ts';
import {reviewedBooks181History} from './reviewed-books181-identity.ts';
import { reviewedBooks181RecoveryInventory } from './reviewed-books181-inventory.ts';
import {fieldService180History} from './field-service180-identity.ts';
import { fieldService180RecoveryInventory } from './field-service180-inventory.ts';
import {checkedReports179History} from './checked-reports179-identity.ts';
import { operations178History } from './operations178-identity.ts';
import { operations178RecoveryInventory } from './operations178-inventory.ts';
import { ownerOperations177History } from './owner-operations177-identity.ts';
import { ownerOperations177RecoveryInventory } from './owner-operations177-inventory.ts';
import { unclassified173History } from './unclassified173-identity.ts';
import { unclassified174History } from './unclassified174-identity.ts';
import { currentAccounting175History } from './current-accounting175-identity.ts';
import { resolutionReference176History } from './resolution-reference176-identity.ts';
import { unclassified173RecoveryInventory } from './unclassified173-recovery-inventory.ts';
import { periodClosing168RecoveryInventory } from './period-closing168-recovery-inventory.ts';
import { ownerWorkspace167InstanceSourceInventory } from './owner-workspace167-source-inventory.ts';
import { ownerCustodyInterval165InstanceSourceInventory } from './owner-custody-interval165-source-inventory.ts';
import { ownerReference163InstanceSourceInventory } from './owner-reference163-source-inventory.ts';
import { ownerMixedFeeInstanceSourceInventory } from './owner-mixed-fee-source-inventory.ts';
import { ownerExternalMatchInstanceSourceInventory } from './owner-external-match-source-inventory.ts';
import { ownerExternalEvidenceInstanceSourceInventory } from './owner-external-evidence-source-inventory.ts';
import { ownerActualReturnInstanceSourceInventory } from './owner-actual-return-source-inventory.ts';
import { ownerOpeningInstanceSourceInventory } from './owner-opening-source-inventory.ts';
import { ownerFundingInstanceSourceInventory } from './owner-funding-source-inventory.ts';
import { fee150SourceInventory } from './fee150-source-inventory.ts';
import { ownerCustodyInstanceSourceInventory } from './owner-custody-source-inventory.ts';
import { openingTransfer148SourceInventory } from './opening-transfer148-source-inventory.ts';
import { businessTransfer147SourceInventory } from './business-transfer147-source-inventory.ts';
import { periodClose146SourceInventory } from './period-close146-source-inventory.ts';
import { openingPosted144SourceInventory } from './opening-posted144-source-inventory.ts';
import { openingBalanceDetails143SourceInventory } from './opening-balance-details143-source-inventory.ts';
// Declared FK metadata and source-snapshot orphan checks, not every logical or
// polymorphic business reference. Credentials and external parents are not read.
import { isLiveRecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { instanceSourceInventory138 } from './instance-source-inventory138.ts';
import { openingFunds139SourceInventory } from './opening-funds139-source-profile.ts';
import { openingSupplier141SourceInventory } from './opening-supplier141-source-inventory.ts';
import { openingDocument142SourceInventory } from './opening-document142-source-inventory.ts';
export type InstanceSourceForeignKey = Readonly<{
  source: string;
  name: string;
  columns: readonly string[];
  target: string;
  targetColumns: readonly string[];
  match: 'simple' | 'full';
  constraintValidated: boolean;
  verification: 'snapshot_no_orphans' | 'excluded_column' | 'external_source';
}>;
export async function captureInstanceSourceReferences(
  snapshot: RecoveryBackupSnapshot,
  signal: AbortSignal,
  candidate:
    | boolean
    | 'supplier141'
    | 'document142'
    | 'balance143'
    | 'posted144'
    | 'counts146'
    | 'transfers147'
    | 'opening148'
    | 'fees150'
    | 'ownerCustody'
    | 'ownerFunding'
    | 'ownerOpening'
    | 'ownerActualReturn'
    | 'ownerExternalEvidence'
    | 'ownerExternalMatch'
    | 'ownerMixedFees'
    | 'ownerAliases'
    | 'intervalReviews165'
    | 'workspace167'
    | 'closing171'
    | 'unclassified173'
    | 'unclassified174'
    | 'accounting175'
    | 'resolution176'
    | 'owner177' | 'operations178' | 'checked179' | 'field180' | 'books181' | 'physical182' | 'settlement183' | 'csv184' = false,
) {
  function require(value: unknown): asserts value {
    if (!value) throw Error('INSTANCE_SOURCE_REFERENCES_REVIEW_REQUIRED');
  }
  require(isLiveRecoveryBackupSnapshot(snapshot) && snapshot.databaseRole === 'crest_backup_reader');
  signal.throwIfAborted();
  if (
    candidate==='csv184'||candidate==='settlement183'||candidate==='physical182'||candidate==='books181'||candidate==='field180'||candidate==='checked179'||candidate==='operations178'||
    candidate === 'owner177' ||
    candidate === 'unclassified173' ||
    candidate === 'unclassified174' ||
    candidate === 'resolution176' ||
    candidate === 'accounting175'
  ) {
    const history = (
      await snapshot.query(
        'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 185',
      )
    ).rows;
    require(
      candidate==='csv184'?statementCsv184History(history):candidate==='settlement183'?settlementClose183History(history):candidate==='physical182'?physicalMoney182History(history):candidate==='books181'?reviewedBooks181History(history):candidate==='field180'?fieldService180History(history):candidate==='checked179'?checkedReports179History(history):candidate==='operations178'?operations178History(history):candidate === 'owner177'
        ? ownerOperations177History(history)
        : candidate === 'resolution176'
          ? resolutionReference176History(history)
          : candidate === 'accounting175'
            ? currentAccounting175History(history)
            : candidate === 'unclassified174'
              ? unclassified174History(history)
              : unclassified173History(history),
    );
  }
  const inventory = new Map(
      (candidate==='csv184'?statementCsv184RecoveryInventory:candidate==='settlement183'?settlementClose183RecoveryInventory:candidate==='physical182'?physicalMoney182RecoveryInventory:candidate==='books181'?reviewedBooks181RecoveryInventory:candidate==='field180'?fieldService180RecoveryInventory:candidate==='checked179'||candidate==='operations178'?operations178RecoveryInventory:candidate === 'owner177'
        ? ownerOperations177RecoveryInventory
        : candidate === 'unclassified173' ||
            candidate === 'unclassified174' ||
            candidate === 'resolution176' ||
            candidate === 'accounting175'
          ? unclassified173RecoveryInventory
          : candidate === 'closing171'
            ? periodClosing168RecoveryInventory
            : candidate === 'workspace167'
              ? ownerWorkspace167InstanceSourceInventory
              : candidate === 'intervalReviews165'
                ? ownerCustodyInterval165InstanceSourceInventory
                : candidate === 'ownerAliases'
                  ? ownerReference163InstanceSourceInventory
                  : candidate === 'ownerMixedFees'
                    ? ownerMixedFeeInstanceSourceInventory
                    : candidate === 'ownerExternalMatch'
                      ? ownerExternalMatchInstanceSourceInventory
                      : candidate === 'ownerExternalEvidence'
                        ? ownerExternalEvidenceInstanceSourceInventory
                        : candidate === 'ownerActualReturn'
                          ? ownerActualReturnInstanceSourceInventory
                          : candidate === 'ownerOpening'
                            ? ownerOpeningInstanceSourceInventory
                            : candidate === 'ownerFunding'
                              ? ownerFundingInstanceSourceInventory
                              : candidate === 'ownerCustody'
                                ? ownerCustodyInstanceSourceInventory
                                : candidate === 'fees150'
                                  ? fee150SourceInventory
                                  : candidate === 'opening148'
                                    ? openingTransfer148SourceInventory
                                    : candidate === 'transfers147'
                                      ? businessTransfer147SourceInventory
                                      : candidate === 'counts146'
                                        ? periodClose146SourceInventory
                                        : candidate === 'posted144'
                                          ? openingPosted144SourceInventory
                                          : candidate === 'balance143'
                                            ? openingBalanceDetails143SourceInventory
                                            : candidate === 'document142'
                                              ? openingDocument142SourceInventory
                                              : candidate === 'supplier141'
                                                ? openingSupplier141SourceInventory
                                                : candidate
                                                  ? openingFunds139SourceInventory
                                                  : instanceSourceInventory138
      ).map((source) => [source.source, source]),
    ),
    quote = (value: string) => '"' + value.replaceAll('"', '""') + '"',
    relation = (value: string) => value.split('.').map(quote).join('.');
  const definitions = (
    await snapshot.query(`SELECT n.nspname||'.'||c.relname AS source,f.conname AS name,
  ARRAY(SELECT a.attname::text FROM unnest(f.conkey) WITH ORDINALITY k(num,pos) JOIN pg_catalog.pg_attribute a ON a.attrelid=f.conrelid AND a.attnum=k.num ORDER BY k.pos) AS local_columns,
  pn.nspname||'.'||p.relname AS target,
  ARRAY(SELECT a.attname::text FROM unnest(f.confkey) WITH ORDINALITY k(num,pos) JOIN pg_catalog.pg_attribute a ON a.attrelid=f.confrelid AND a.attnum=k.num ORDER BY k.pos) AS target_columns,
  f.confmatchtype::text AS match,f.convalidated AS validated
  FROM pg_catalog.pg_constraint f JOIN pg_catalog.pg_class c ON c.oid=f.conrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  JOIN pg_catalog.pg_class p ON p.oid=f.confrelid JOIN pg_catalog.pg_namespace pn ON pn.oid=p.relnamespace
  WHERE f.contype='f' AND n.nspname IN('crest','crest_private')
  ORDER BY (n.nspname||'.'||c.relname) COLLATE "C",f.conname COLLATE "C"`)
  ).rows;
  require(definitions.length > 0 && definitions.length <= 4096);
  const result: InstanceSourceForeignKey[] = [],
    seen = new Set<string>();
  // Check in bounded groups to avoid a network round trip per constraint.
  // EXISTS stops at the first orphan. A single orphan invalidates the entire capture.
  const checks: string[] = [];
  async function flush() {
    if (!checks.length) return;
    signal.throwIfAborted();
    require(isLiveRecoveryBackupSnapshot(snapshot));
    const { rows } = await snapshot.query('SELECT ' + checks.join(' OR ') + ' AS missing');
    require(rows.length === 1 && rows[0]?.missing === false);
    checks.length = 0;
  }
  for (const row of definitions) {
    signal.throwIfAborted();
    const source = inventory.get(row.source),
      target = inventory.get(row.target);
    require(
      source &&
        typeof row.target === 'string' &&
        typeof row.name === 'string' &&
        row.name.length > 0 &&
        Array.isArray(row.local_columns) &&
        row.local_columns.length > 0 &&
        row.local_columns.length <= 32 &&
        row.local_columns.every((x: unknown) => typeof x === 'string') &&
        Array.isArray(row.target_columns) &&
        row.target_columns.length === row.local_columns.length &&
        row.target_columns.every((x: unknown) => typeof x === 'string') &&
        ['s', 'f'].includes(row.match) &&
        typeof row.validated === 'boolean',
    );
    const columns = row.local_columns as string[],
      targetColumns = row.target_columns as string[];
    const key = row.source + ':' + row.name;
    require(!seen.has(key));
    seen.add(key);
    let verification: InstanceSourceForeignKey['verification'];
    if (!target) verification = 'external_source';
    else if (
      !columns.every((column) => source.columns.includes(column)) ||
      !targetColumns.every((column) => target.columns.includes(column))
    )
      verification = 'excluded_column';
    else {
      const notNull = columns.map((column) => 'c.' + quote(column) + ' IS NOT NULL'),
        allNotNull = notNull.join(' AND '),
        partialNull =
          row.match === 'f' ? '((' + notNull.join(' OR ') + ') AND NOT (' + allNotNull + ')) OR ' : '';
      const equal = columns
        .map((column, index) => 'p.' + quote(targetColumns[index]!) + '=c.' + quote(column))
        .join(' AND ');
      checks.push(
        'EXISTS(SELECT 1 FROM ONLY ' +
          relation(row.source) +
          ' c WHERE ' +
          partialNull +
          '((' +
          allNotNull +
          ') AND NOT EXISTS(SELECT 1 FROM ONLY ' +
          relation(row.target) +
          ' p WHERE ' +
          equal +
          ')))',
      );
      if (checks.length === 24) await flush();
      verification = 'snapshot_no_orphans';
    }
    result.push(
      Object.freeze({
        source: row.source,
        name: row.name,
        columns: Object.freeze([...columns]),
        target: row.target,
        targetColumns: Object.freeze([...targetColumns]),
        match: row.match === 's' ? 'simple' : 'full',
        constraintValidated: row.validated,
        verification,
      }),
    );
  }
  await flush();
  signal.throwIfAborted();
  require(isLiveRecoveryBackupSnapshot(snapshot));
  return Object.freeze(result);
}
