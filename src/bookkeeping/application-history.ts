import 'server-only';
import { parseAllocationUnapplicationResult } from './allocation-unapplication-contract.ts';
import { parseFundApplicationResult } from './fund-application-contract.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';
import { type History, type Row, check, field, json, object } from './clearing-history.ts';

// Validate movement lineage independently of the database functions. Never
// infer ancestry from equal amounts, nearby dates or a customer name.
function single(rows: readonly Row[]) {
  check(rows.length === 1);
  return rows[0]!;
}

function bounds(row: Row) {
  const first = BigInt(field(row, 'first_cent')),
    last = BigInt(field(row, 'last_cent'));
  check(first > 0n && first <= last);
  return { first, last, cents: String(last - first + 1n) };
}

function distinctWithin(source: Row, portions: readonly Row[]) {
  const limit = bounds(source);
  let previous = limit.first - 1n;
  for (const span of portions
    .map(bounds)
    .sort((a, b) => (a.first === b.first ? 0 : a.first < b.first ? -1 : 1))) {
    check(span.first > previous && span.last <= limit.last);
    previous = span.last;
  }
}

function before(h: History, source: Row, later: Row) {
  check(
    h.sequence(source.id) < h.sequence(later.id) &&
      field(source, 'effective_on') <= field(later, 'effective_on'),
  );
}

function posting(h: History, row: Row, lot: Row, item: Row, apply: boolean) {
  const key = apply ? 'fund_application_id' : 'unapplication_id';
  const action = apply ? 'apply' : 'unapply';
  const e = single(h.linked('financial_events', key, row.id));
  const g = h.get('atomic_finance_groups', e.group_id);
  const op = h.get('crest_private.operations', row.operation_id);
  const paired = !apply && op.command_type === 'finance.invoice.credit_paired';
  const response = object(json(op, 'result'));
  const result = paired ? object(response.release) : response;
  const reference = { operationId: field(op, 'operation_id'), recoveryEpoch: field(op, 'recovery_epoch') };
  const raw = { state: 'committed', receipt: result };
  const parsed = apply
    ? parseFundApplicationResult(raw, h.business, { ...reference, fundApplicationId: field(row, 'id') })
    : parseAllocationUnapplicationResult(raw, h.business, {
        ...reference,
        unapplicationId: field(row, 'id'),
      });
  check(parsed.state === 'committed');
  const r = parsed.receipt;
  check(
    e.template === (apply ? 'P04' : 'P05') &&
      e.event_sequence === '1' &&
      e.template_version === '1' &&
      e.id === r.eventId &&
      e.effective_on === r.effectiveOn &&
      g.operation_id === row.operation_id &&
      g.created_by === row.created_by &&
      op.actor_id === row.created_by &&
      g.recovery_epoch === op.recovery_epoch &&
      (paired || op.command_type === (apply ? 'finance.funds.apply' : 'finance.allocation.unapply')) &&
      op.state === 'committed' &&
      op.result_schema_version === String(response.schemaVersion) &&
      r.firstCent === row.first_cent &&
      r.lastCent === row.last_cent &&
      r.reason === row.reason &&
      r.fundLotId === lot.id &&
      r.customerId === lot.customer_id &&
      r.fundingOriginId === lot.origin_id &&
      r.parentPartitionId === lot.parent_partition_id &&
      r.fundsAccountId === lot.account_id &&
      r.mappingId === lot.mapping_id &&
      r.receivableId === item.id &&
      r.arAccountId === item.account_id &&
      item.customer_id === lot.customer_id,
  );
  if (apply) {
    check(result.unapplicationId === lot.unapplication_id && result.invoiceId === item.invoice_id);
    if (lot.clearing_decision_id !== null)
      check((result.schemaVersion === 6||result.schemaVersion===7) && object(result.fundSource).decisionId === lot.clearing_decision_id);
    if(result.schemaVersion===7){
      if(object(result.fundSource).kind==='legacy_settlement'){
        const legacy=h.priorPayment(lot.id);
        check(legacy?.event_id===lot.id&&legacy?.root_id===lot.origin_id);
        before(h,h.get('financial_events',lot.id),e);
      }
      if(object(result.receivableSource).kind==='legacy_collection_failure'){
        const legacy=h.priorPayment(item.id);
        check(legacy?.kind==='charge_failure'&&legacy.event_id===item.id);
        before(h,h.get('financial_events',item.id),e);
      }
    }
    if (lot.unapplication_id !== null)
      before(h, single(h.linked('financial_events', 'unapplication_id', lot.unapplication_id)), e);
    if (lot.clearing_decision_id !== null)
      before(h, h.get('financial_events', h.get('clearing_decisions', lot.clearing_decision_id).event_id), e);
  } else {
    check(
      lot.original_cents === r.cents &&
        (row.allocation_id !== null
          ? result.schemaVersion === 1 && result.allocationId === row.allocation_id
          : result.schemaVersion === 2 && result.fundApplicationId === row.fund_application_id),
    );
    if (paired) {
      const link = single(h.linked('paired_invoice_credit_releases', 'unapplication_id', row.id));
      const credit = single(h.linked('financial_events', 'invoice_credit_id', link.invoice_credit_id));
      check(
        link.operation_id === row.operation_id &&
          credit.group_id === g.id &&
          credit.event_sequence === '2' &&
          credit.template === 'P07' &&
          credit.effective_on === e.effective_on &&
          object(response.credit).invoiceCreditId === link.invoice_credit_id,
      );
    }
  }
  const audit = h
    .linked('crest_private.audit_events', 'operation_id', op.operation_id)
    .filter((a) => a.entity_id === row.id && a.action === action);
  verifyRetainedFinancialSourceAudit(
    audit,
    op,
    apply ? 'customer_fund_applications' : 'allocation_unapplications',
    field(row, 'id'),
    action,
    field(row, 'reason'),
    result,
  );
  const journal = single(h.linked('journal_entries', 'event_id', e.id));
  const lines = h.linked('journal_lines', 'entry_id', journal.id);
  const ar = single(lines.filter((l) => l.purpose === action + '_ar')),
    funds = single(lines.filter((l) => l.purpose === action + '_funds'));
  check(
    lines.length === 2 &&
      h.linked('money_movements', 'event_id', e.id).length === 0 &&
      ar[key] === row.id &&
      funds[key] === row.id &&
      ar.receivable_id === item.id &&
      ar.account_id === item.account_id &&
      funds.fund_lot_id === lot.id &&
      funds.account_id === lot.account_id &&
      funds.fixed_mapping_id === lot.mapping_id &&
      funds.debit_cents === (apply ? r.cents : '0') &&
      funds.credit_cents === (apply ? '0' : r.cents) &&
      ar.debit_cents === funds.credit_cents &&
      ar.credit_cents === funds.debit_cents,
  );
  return e;
}

function release(h: History, u: Row) {
  const lot = single(h.linked('customer_fund_lots', 'unapplication_id', u.id));
  const direct = u.allocation_id !== null;
  check(direct === (u.fund_application_id === null));
  const applied = direct
    ? h.get('allocation_events', u.allocation_id)
    : h.get('customer_fund_applications', u.fund_application_id);
  const item = h.get('receivable_items', applied.receivable_id);
  const event = posting(h, u, lot, item, false);
  if (direct) {
    const p = h.get('funding_partitions', applied.partition_id);
    const root = h.get('funding_origins', p.origin_id);
    const original = h.get('financial_events', applied.event_id);
    check(
      root.id === lot.origin_id &&
        root.payment_id === original.payment_id &&
        original.template === 'P03' &&
        root.customer_id === lot.customer_id &&
        p.id === lot.parent_partition_id,
    );
    before(h, original, event);
  } else {
    const parent = h.get('customer_fund_lots', applied.fund_lot_id);
    check(
      parent.id !== lot.id &&
        parent.origin_id === lot.origin_id &&
        parent.parent_partition_id === lot.parent_partition_id &&
        parent.customer_id === lot.customer_id &&
        lot.clearing_decision_id === null,
    );
    before(h, single(h.linked('financial_events', 'fund_application_id', applied.id)), event);
  }
}

// Each edge points to a strictly earlier posting. One indexed pass verifies
// the graph, including long chains of partial releases and reapplications.
export function verifyApplicationHistory(h: History) {
  const applications = h.index('customer_fund_applications');
  for (const u of h.index('allocation_unapplications').values()) release(h, u);
  for (const a of h.index('allocation_events').values()) {
    check(!applications.has(field(a, 'id')));
    const partition = h.get('funding_partitions', a.partition_id);
    check(bounds(partition).cents === a.cents);
    distinctWithin(partition, [
      ...h.linked('allocation_unapplications', 'allocation_id', a.id),
      ...h.linked('collection_failure_components', 'allocation_id', a.id),
    ]);
  }
  for (const a of applications.values()) {
    const lot = h.get('customer_fund_lots', a.fund_lot_id);
    const consumption = single(h.linked('fund_lot_range_consumptions', 'fund_application_id', a.id));
    check(
      consumption.fund_lot_id === lot.id &&
        consumption.first_cent === a.first_cent &&
        consumption.last_cent === a.last_cent,
    );
    posting(h, a, lot, h.get('receivable_items', a.receivable_id), true);
    distinctWithin(a, [
      ...h.linked('allocation_unapplications', 'fund_application_id', a.id),
      ...h.linked('collection_failure_components', 'fund_application_id', a.id),
    ]);
  }
  for (const lot of h.index('customer_fund_lots').values()) {
    const root = h.get('funding_origins', lot.origin_id);
    const partition = h.get('funding_partitions', lot.parent_partition_id);
    check(root.id === partition.origin_id);
    if (root.payment_id === null && root.opening_root_id === null) {
      const legacy=h.priorPayment(lot.id);
      if(legacy){
        check(legacy.event_id===lot.id&&legacy.root_id===root.id&&legacy.customer_id===lot.customer_id
         &&lot.unapplication_id===null&&lot.clearing_decision_id===null);
      }else check((lot.unapplication_id !== null) !== (lot.clearing_decision_id !== null));
      if (lot.unapplication_id !== null)
        check(h.get('allocation_unapplications', lot.unapplication_id).fund_application_id !== null);
    }
    if (lot.unapplication_id !== null)
      distinctWithin(
        h.get('allocation_unapplications', lot.unapplication_id),
        h.linked('fund_lot_range_consumptions', 'fund_lot_id', lot.id),
      );
  }
  for (const event of h.index('financial_events').values()) {
    if (event.template === 'P04') h.get('customer_fund_applications', event.fund_application_id);
    if (event.template === 'P05') h.get('allocation_unapplications', event.unapplication_id);
  }
}
