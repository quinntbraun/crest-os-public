import { statementFileHistory, csvProofSources } from '../bookkeeping/statement-csv-history.ts';
import { csvHistoryInventory } from '../bookkeeping/statement-csv-columns.ts';
import { legacySettlementHistory } from '../bookkeeping/legacy-history.ts';
import { settlementOrder } from '../bookkeeping/settlement-source-columns.ts';
import { bookProofOrder, reviewedBookHistory } from '../bookkeeping/reviewed-book-history.ts';
import { physicalOrder } from '../bookkeeping/physical-source-columns.ts';
import { physicalMoneyHistory } from '../bookkeeping/physical-money-history.ts';
import type { BusinessStreamRow } from '../security/business-source-stream.ts';
import { reviewedBookTemplates } from '../bookkeeping/reviewed-book-journal.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';

const tables = new Map(csvHistoryInventory.map((t) => [t.source, t]));
const involved = (field: string, key: string) =>
  'EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.' +
  field +
  ')=(r.business_id,r.' +
  key +
  '))';
const filters: Readonly<Record<string, string>> = {
  'crest_private.audit_events': "r.entity_kind='book_adjustments'",
  'crest_private.operations': "r.command_type LIKE 'finance.books.%'",
  'crest.atomic_finance_groups': involved('operation_id', 'operation_id'),
  'crest.financial_events':
    "r.template IN('" +
    reviewedBookTemplates.join("','") +
    "') OR " +
    involved('event_id', 'id') +
    ' OR EXISTS(SELECT FROM crest.atomic_finance_groups g JOIN crest.book_adjustments b ON (b.business_id,b.operation_id)=(g.business_id,g.operation_id) WHERE (g.business_id,g.id)=(r.business_id,r.group_id))',
  'crest.journal_entries': involved('event_id', 'event_id'),
  'crest.journal_lines':
    "left(r.purpose,5)='book_' OR EXISTS(SELECT FROM crest.journal_entries j JOIN crest.book_adjustments b ON (b.business_id,b.event_id)=(j.business_id,j.event_id) WHERE (j.business_id,j.id)=(r.business_id,r.entry_id))",
  'crest.money_movements': involved('event_id', 'event_id'),
  'crest.external_money_evidence':
    'EXISTS(SELECT FROM crest.money_movements m JOIN crest.book_adjustments b ON (b.business_id,b.event_id)=(m.business_id,m.event_id) WHERE (m.business_id,m.evidence_id)=(r.business_id,r.id))',
  'crest.posted_expenses': involved('id', 'id'),
  'crest.owner_contribution_lots': involved('event_id', 'event_id'),
  'crest.owner_obligations': involved('event_id', 'event_id'),
};
function projection(name: string) {
  if (!/^[a-z][a-z_0-9]*$/.test(name)) throw Error('RECOVERY_BOOK_LAYOUT_REQUIRED');
  const key = '"' + name + '"';
  return name.endsWith('_at')
    ? `to_char(r.${key} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ${key}`
    : 'r.' + key + '::text AS ' + key;
}

// No definer or posting function is called by a recovery reader. Replay even
// when the whole business is too large to materialize as a single JS object.
export async function verifyRecoveryBooks181(query: RecoveryBackupSnapshot['query'], business: string) {
  const proof = reviewedBookHistory(business);
  for (const table of bookProofOrder) await stream(query, business, table, proof.batch, filters[table]);
  return proof.finish();
}

const physicalFilter: Readonly<Record<string, string>> = {
  'crest_private.audit_events':
    "r.entity_kind IN ('payments','collection_failures','business_transfer_legs')",
  'crest_private.operations':
    "r.command_type IN ('finance.receipt.record','finance.collection.adjust','finance.business_transfer.record')",
  'crest.financial_events': "r.template IN ('P03','P11','P17','P18','P19')",
  'crest.journal_entries':
    "r.event_id IN (SELECT e.id FROM crest.financial_events e WHERE e.business_id=$1 AND e.template IN ('P03','P11','P17','P18','P19'))",
  'crest.journal_lines':
    "r.entry_id IN (SELECT j.id FROM crest.journal_entries j JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id) WHERE j.business_id=$1 AND e.template IN ('P03','P11','P17','P18','P19'))",
};

export async function verifyRecoveryPhysicalMoney(query: RecoveryBackupSnapshot['query'], business: string) {
  const proof = physicalMoneyHistory(business);
  for (const table of physicalOrder) {
    if (table === 'crest_private.audit_events' && !proof.hasEvents()) break;
    await stream(query, business, table, proof.batch, physicalFilter[table]);
  }
  return proof.finish();
}
// Read only the relevant event families for large recoveries. The portable
// and database readers share one independent verifier.
const settlementFilters: Readonly<Record<string, string>> = {
  'crest_private.audit_events': "r.entity_kind='legacy_settlements'",
  'crest_private.operations': "r.command_type IN ('finance.legacy.post','finance.legacy.retire')",
  'crest.atomic_finance_groups':
    'EXISTS(SELECT FROM crest.legacy_settlements s WHERE(s.business_id,s.operation_id)=(r.business_id,r.operation_id))',
  'crest.financial_events':
    "r.template IN ('P03','P04','P05','P07','P08','P10','P11') OR EXISTS(SELECT FROM crest.atomic_finance_groups g JOIN crest.legacy_settlements s ON(s.business_id,s.operation_id)=(g.business_id,g.operation_id) WHERE(g.business_id,g.id)=(r.business_id,r.group_id))",
  'crest.journal_entries':
    "EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id)=(r.business_id,r.event_id) AND e.template IN ('P03','P04','P05','P07','P08','P10','P11'))",
  'crest.journal_lines':
    "left(r.purpose,7)='legacy_' OR r.receivable_id IS NOT NULL OR EXISTS(SELECT FROM crest.journal_entries j JOIN crest.legacy_settlements s ON (s.business_id,s.event_id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(r.business_id,r.entry_id))",
  'crest.money_movements':
    'EXISTS(SELECT FROM crest.legacy_settlements s WHERE(s.business_id,s.event_id)=(r.business_id,r.event_id))',
};
export async function verifyRecoverySettlements(query: RecoveryBackupSnapshot['query'], business: string) {
  const proof = legacySettlementHistory(business);
  for (const table of settlementOrder) {
    if (!proof.hasRecords() && table !== 'crest.legacy_settlements' && !table.startsWith('crest_private.'))
      continue;
    await stream(query, business, table, proof.batch, settlementFilters[table]);
  }
  return proof.finish();
}

export async function verifyRecoveryStatementFiles(query:RecoveryBackupSnapshot['query'], business:string) {
  const proof=statementFileHistory(business);
  for(const table of csvProofSources)await stream(query,business,table,proof.batch,
    table==='crest_private.operations'?"r.command_type='finance.statement.stage'":undefined);
  return proof.finish();
}

async function stream(
  query: RecoveryBackupSnapshot['query'],
  business: string,
  table: string,
  accept: (table: string, rows: readonly BusinessStreamRow[]) => void,
  filter: string | undefined,
) {
  const descriptor = tables.get(table);
  if (!descriptor) throw Error('RECOVERY_BOOK_LAYOUT_REQUIRED');
  await query(
    'DECLARE crest_book_history NO SCROLL CURSOR FOR SELECT ' +
      descriptor.columns.map(projection).join(',') +
      ' FROM ONLY ' +
      table +
      ' r WHERE r.business_id=$1::uuid' +
      (filter ? ' AND (' + filter + ')' : ''),
    [business],
  );
  try {
    for (;;) {
      const { rows } = await query('FETCH FORWARD 256 FROM crest_book_history');
      accept(table, rows);
      if (rows.length < 256) break;
    }
  } finally {
    await query('CLOSE crest_book_history');
  }
}
