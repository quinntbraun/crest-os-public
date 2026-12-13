import { settlementHistoryInventory } from '../bookkeeping/settlement-source-columns.ts';
import { physicalHistoryInventory } from '../bookkeeping/physical-source-columns.ts';
import { reviewedHistoryInventory } from '../bookkeeping/book-source-columns.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { ownerBusinessSourceInventory } from '../bookkeeping/owner-source-columns.ts';

// Reconcile independent foreign paths as sets. A balanced trial balance alone
// cannot detect a payment assigned to another entry or a changed expense.
// These are reader-side checks, with no calls to privileged command routines.
// The draft amount is always checked, including split purchases. In edition
// 181 a split has several independently replayed debits and an optional draw.
// Only those exact, separately checked event IDs bypass the single-leg test.
function expenseMismatch(books: boolean) {
  const single = books
    ? `NOT EXISTS(SELECT FROM crest.book_adjustments b
  WHERE (b.business_id,b.id,b.event_id,b.kind)=(p.business_id,p.id,e.id,'split_purchase'))`
    : 'true';
  return `SELECT FROM crest.posted_expenses p
    LEFT JOIN crest.expense_revisions d ON (d.business_id,d.expense_id,d.revision)=(p.business_id,p.expense_id,p.expense_revision)
    LEFT JOIN crest.financial_events e ON (e.business_id,e.posted_expense_id)=(p.business_id,p.id)
    LEFT JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
    LEFT JOIN crest.journal_lines l ON (l.business_id,l.entry_id,l.account_id)=(j.business_id,j.id,p.expense_account_id)
    WHERE p.gross_cents::text IS DISTINCT FROM d.payload->>'amountCents'
      OR (${single} AND (l.debit_cents IS DISTINCT FROM p.gross_cents OR l.fixed_mapping_id IS DISTINCT FROM p.mapping_id))`;
}

const tests = {
  groups: `SELECT FROM crest.atomic_finance_groups g
    LEFT JOIN crest_private.operations o USING(business_id,operation_id)
    WHERE o.id IS NULL OR o.state<>'committed' OR g.created_by IS DISTINCT FROM o.actor_id
      OR o.recovery_epoch IS DISTINCT FROM g.recovery_epoch
      OR NOT EXISTS (SELECT FROM crest.financial_events f
        WHERE (f.business_id,f.group_id)=(g.business_id,g.id))`,
  events: `SELECT FROM crest.financial_events e
    LEFT JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    LEFT JOIN crest.accounting_periods p ON (p.business_id,p.id)=(e.business_id,e.period_id)
    LEFT JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
    WHERE g.id IS NULL OR p.id IS NULL OR e.time_zone<>p.time_zone
      OR e.effective_on NOT BETWEEN p.starts_on AND p.through_on
      OR (e.zero_effect_reason IS NULL) IS DISTINCT FROM (j.id IS NOT NULL)`,
  movements: `WITH parts AS (
    SELECT l.business_id,l.money_movement_id AS id,l.account_id,j.event_id,
        sum(l.debit_cents::numeric-l.credit_cents) AS cents
    FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
    WHERE l.money_movement_id IS NOT NULL
    GROUP BY l.business_id,l.money_movement_id,l.account_id,j.event_id)
    SELECT FROM parts p FULL JOIN crest.money_movements m USING (business_id,id,account_id,event_id)
    WHERE m.signed_cents IS DISTINCT FROM p.cents`,
  expenses: expenseMismatch(false),
  closes: `SELECT FROM crest.accounting_period_closes c
    WHERE c.source_snapshot->>'sourceSha256' IS DISTINCT FROM c.source_snapshot_sha256
      OR c.source_snapshot_sha256 IS DISTINCT FROM encode(sha256(convert_to((c.source_snapshot->'snapshot')::text,'UTF8')),'hex')
      OR c.report_original IS DISTINCT FROM c.source_snapshot#>'{snapshot,trialBalance}'
      OR c.report_sha256 IS DISTINCT FROM encode(sha256(convert_to(c.report_original::text,'UTF8')),'hex')
      OR c.plan_sha256 IS DISTINCT FROM encode(sha256(convert_to(c.plan_material::text,'UTF8')),'hex')
      OR c.source_confirmation IS DISTINCT FROM c.plan_material->'confirmation'
      OR c.source_snapshot_sha256 IS DISTINCT FROM c.plan_material#>>'{review,basis,sourceSha256}'`,
  decisions: `SELECT FROM crest.clearing_decisions d
    LEFT JOIN crest.financial_events e ON (e.business_id,e.id)=(d.business_id,d.event_id)
    LEFT JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    LEFT JOIN crest_private.operations o ON (o.business_id,o.operation_id)=(d.business_id,d.operation_id)
    LEFT JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(d.business_id,d.event_id)
    LEFT JOIN crest.account_mapping_versions h ON (h.business_id,h.id)=(d.business_id,d.holding_mapping_id)
    LEFT JOIN crest.account_mapping_versions t ON (t.business_id,t.id)=(d.business_id,d.target_mapping_id)
    LEFT JOIN crest.tax_payable_mapping_versions tax ON (tax.business_id,tax.id)=(d.business_id,d.jurisdiction_mapping_id)
    WHERE d.source_sha256<>encode(sha256(convert_to(jsonb_build_array('crest.clearing.v1',to_jsonb(d)-'source_sha256'-'created_at')::text,'UTF8')),'hex')
      OR (e.template,e.effective_on,e.event_sequence,g.operation_id,g.created_by,o.command_type)
        IS DISTINCT FROM (CASE d.kind WHEN 'inflow' THEN 'P35' WHEN 'claim' THEN 'P16' ELSE 'P34' END,d.effective_on,1,d.operation_id,d.created_by,'finance.clearing.resolve'::text)
      OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array(o.command_type,1,d.business_id,d.created_by,o.recovery_epoch,d.request)::text,'UTF8')),'hex')
      OR (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(d.business_id,j.id))<>2
      OR EXISTS (SELECT FROM (VALUES
        ('clearing_holding',h.account_id,h.id,(d.kind<>'outflow')=(d.action='classify'),NULL::uuid),
        ('clearing_target',coalesce(t.account_id,tax.account_id),t.id,(d.kind='outflow')=(d.action='classify'),
          CASE WHEN d.cause='customer_payment' THEN coalesce(d.reverses_id,d.id) END))
       AS x(purpose,account_id,mapping_id,debit,lot) WHERE NOT EXISTS (
         SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.clearing_decision_id)=(d.business_id,j.id,d.id)
          AND (l.purpose,l.account_id,l.fixed_mapping_id,l.fund_lot_id,l.debit_cents,l.credit_cents,l.unclassified_money_item_id)
           IS NOT DISTINCT FROM (x.purpose,x.account_id,x.mapping_id,x.lot,
             CASE WHEN x.debit THEN d.cents ELSE 0 END,CASE WHEN x.debit THEN 0 ELSE d.cents END,e.unclassified_money_item_id)))`,
};

type Query = RecoveryBackupSnapshot['query'];
export async function verifyRecoveryLedger178(query: Query, books = false) {
  await query("SET LOCAL timezone='UTC'");
  await query("SET LOCAL datestyle='ISO, YMD'");
  for (const [test, sql] of Object.entries(tests)) {
    const evidence = books && test === 'expenses' ? expenseMismatch(true) : sql;
    if ((await query('SELECT NOT EXISTS (' + evidence + ') AS valid')).rows[0]?.valid !== true)
      throw Error('RECOVERY_LEDGER_REQUIRED_' + test.toUpperCase());
  }
}

// Use exact counts, never optimizer estimates. This avoids sorting a
// multi-gigabyte audit table just to discover that it cannot fit in a 32 MiB
// diagnostic envelope. The pg_dump and row fingerprints always cover it.
export async function recoverySourceSizes178(query: Query, books = false, physical = false,settlement=false) {
  const counts = (settlement?settlementHistoryInventory:physical ? physicalHistoryInventory : books ? reviewedHistoryInventory : ownerBusinessSourceInventory).map(({ source }) => {
    const key = source === 'crest.businesses' ? 'id' : 'business_id';
    if (!/^crest(?:_private)?\.[a-z][a-z0-9_]*$/.test(source)) throw Error('RECOVERY_RELATION_REQUIRED');
    return 'SELECT ' + key + ' AS tenant,count(*) AS n FROM ONLY ' + source + ' GROUP BY ' + key;
  });
  const { rows } = await query(
    'SELECT tenant::text,sum(n)::text AS total FROM (' +
      counts.join(' UNION ALL ') +
      ') items GROUP BY tenant',
  );
  const result = new Map<string, number>();
  for (const row of rows) {
    const count = Number(row.total);
    if (typeof row.tenant !== 'string' || !Number.isSafeInteger(count) || count <= 0 || count > 50000000)
      throw Error('RECOVERY_SOURCE_TOTAL_REQUIRED');
    result.set(row.tenant, count);
  }
  return result;
}
