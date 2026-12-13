import 'server-only';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { customerUuid as uuid } from '../customer/customer-contract.ts';
import { bookRecord, shortText as text } from './reviewed-book-input.ts';
import { parseLegacyReceipt, type LegacyReceipt } from './legacy-review.ts';
import { legacyHash, legacySource, verifyLegacyReceipt } from './legacy-command.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { verifyLegacyLedger, type LedgerIndex } from './legacy-ledger-history.ts';
import {
  assertHistory as check,
  HistoricalCharges,
  originKey,
  lotCreation,
  lotUse,
  disjoint,
  verifySettlementRanges,
} from './legacy-range-history.ts';
import { settlementOrder } from './settlement-source-columns.ts';

function id(v: unknown) {
  check(uuid(v));
  return v;
}
function json(raw: unknown) {
  check(typeof raw === 'string');
  const value: unknown = JSON.parse(raw);
  check(bookRecord(value) && postgresJsonb(value) === raw);
  return value;
}
function sourceRecord(row: Row, business: string) {
  const request = json(row.request),
    review = json(row.review);
  const d = verifyLegacyReceipt(
    parseLegacyReceipt(
      {
        schemaVersion: 1,
        id: row.id,
        businessId: business,
        actorId: row.created_by,
        operationId: row.operation_id,
        state: row.kind === 'register' ? 'registered' : 'posted',
        recordedAt: row.created_at,
        recoveryEpoch: review.recoveryEpoch,
        eventId: row.event_id,
        input: request.input,
        review,
        sourceSha256: row.source_sha256,
      },
      business,
    ),
  );
  for (const [key, value] of Object.entries(legacySource(d))) {
    if (key === 'created_at') continue;
    check(
      row[key] === (value === null ? null : typeof value === 'object' ? postgresJsonb(value) : String(value)),
    );
  }
  return d;
}
function verifyOperation(business: string, op: Row, audit: Row, d?: LegacyReceipt) {
  const a = id(op.actor_id),
    e = id(op.recovery_epoch),
    operation = id(op.operation_id),
    key = id(audit.entity_id);
  const result = json(op.result);
  check(
    op.business_id === business &&
      op.created_by === a &&
      op.schema_version === '1' &&
      op.state === 'committed' &&
      op.result_schema_version === '1' &&
      op.origin === 'manual' &&
      op.import_row_id === null &&
      audit.actor_id === a &&
      audit.created_by === a &&
      audit.origin === 'manual' &&
      audit.import_row_id === null &&
      audit.entity_version === '1' &&
      audit.operation_id === operation &&
      text(audit.reason, 1000) &&
      audit.delta === postgresJsonb({ schemaVersion: 1, before: null, after: result }),
  );
  let body: object;
  if (d) {
    check(
      op.command_type === 'finance.legacy.post' &&
        d.id === key &&
        d.actorId === a &&
        d.recoveryEpoch === e &&
        d.operationId === operation &&
        op.result === postgresJsonb(d) &&
        audit.action === (d.state === 'registered' ? 'record' : 'post') &&
        audit.reason === d.input.reason,
    );
    body = legacySource(d).request;
  } else {
    const originalEpoch = id(result.recoveryEpoch);
    check(
      op.command_type === 'finance.legacy.retire' &&
        audit.action === 'retire' &&
        op.result ===
          postgresJsonb({
            schemaVersion: 1,
            state: 'retired',
            businessId: business,
            actorId: a,
            operationId: operation,
            id: key,
            recoveryEpoch: originalEpoch,
            reviewEpoch: e,
          }),
    );
    body = {
      schemaVersion: 1,
      businessId: business,
      id: key,
      mode: 'retire',
      approvedBy: a,
      originalEpoch,
      reason: audit.reason,
    };
  }
  check(op.payload_hash === legacyHash([op.command_type, 1, business, a, e, body]));
}
function put<T>(m: Map<string, T>, key: string, value: T) {
  check(!m.has(key));
  m.set(key, value);
}
function ledgerRows() {
  const uniqueRows = new Map<string, Map<string, Row>>(),
    links = new Map<string, Row[]>();
  function keep(table: string, r: Row, by?: string) {
    const tableRows = uniqueRows.get(table) ?? new Map<string, Row>();
    put(tableRows, id(r.id), r);
    uniqueRows.set(table, tableRows);
    if (by) {
      const link = table + '/' + by + '/' + id(r[by]),
        slice = links.get(link) ?? [];
      slice.push(r);
      links.set(link, slice);
    }
  }
  const ledger: LedgerIndex = {
    group: (table, by, key) => links.get(table + '/' + by + '/' + key) ?? [],
    unique: (table, key) => {
      const r = uniqueRows.get(table)?.get(key);
      check(r);
      return r;
    },
  };
  return { keep, ledger };
}

type Change = { day: string; stamp: string; amount: bigint; reference: string };
// The original debit and every later collection, release and recovery
// share one receivable. A recovery into funds requires a prior payment.
function verifyDebt(
  charge: LegacyReceipt,
  changes: Change[],
  toFunds: LegacyReceipt[],
  sources: ReadonlyMap<string, LegacyReceipt>,
) {
  const original = BigInt(charge.input.cents);
  let due = 0n;
  changes.sort((a, b) => a.day.localeCompare(b.day) || a.stamp.localeCompare(b.stamp));
  check(changes[0]?.reference === charge.id);
  for (const row of changes) {
    check(row.stamp >= charge.recordedAt && row.day >= charge.input.effectiveOn);
    due += row.amount;
    check(due >= 0n && due <= original);
  }
  let recovered = 0n;
  for (const ref of toFunds.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))) {
    recovered += BigInt(ref.input.cents);
    const paid = changes
      .filter(
        (x) =>
          x.stamp < ref.recordedAt &&
          x.day <= ref.input.effectiveOn &&
          x.reference !== charge.id &&
          sources.get(x.reference)?.input.kind !== 'charge_recovery',
      )
      .reduce((sum, row) => sum - row.amount, 0n);
    check(recovered <= paid);
  }
}
const tables = new Set<string>(settlementOrder);
export function legacySettlementHistory(business: string) {
  const sources = new Map<string, LegacyReceipt>(),
    audit = new Map<string, Row>(),
    ops = new Map<string, Row>();
  const { ledger, keep } = ledgerRows(),
    charges = new HistoricalCharges();
  const wanted = {
    customers: new Set<string>(),
    accounts: new Set<string>(),
    periods: new Set<string>(),
    channelVersions: new Set<string>(),
    mappings: new Set<string>(),
    tax: new Set<string>(),
    roots: new Set<string>(),
    groups: new Set<string>(),
    journals: new Set<string>(),
    evidence: new Set<string>(),
    lots: new Set<string>(),
    receivables: new Set<string>(),
    operations: new Set<string>(),
  };
  const dated = new Map<string, { day: string; stamp: string; reference: string }>(),
    entries = new Map<string, string>(),
    changes = new Map<string, Change[]>(),
    paid = new Map<string, LegacyReceipt[]>();
  const has = (set: Set<string>, key: unknown) => typeof key === 'string' && set.has(key);
  function addSource(row: Row) {
    const d = sourceRecord(row, business),
      x = d.review;
    put(sources, d.id, d);
    charges.add(d.input);
    check(!wanted.operations.has(d.operationId));
    wanted.operations.add(d.operationId);
    wanted.customers.add(x.customerId);
    if (!x.rootId) {
      wanted.roots.add(d.id);
      return;
    }
    wanted.periods.add(id(x.periodId));
    if (x.money) wanted.channelVersions.add(x.money.versionId);
    if (x.taxMappingId) wanted.tax.add(x.taxMappingId);
    for (const line of x.lines) {
      wanted.accounts.add(line.accountId);
      if (line.mappingId) wanted.mappings.add(line.mappingId);
    }
    if (lotCreation(d.input.kind)) wanted.lots.add(d.id);
    if (d.input.kind === 'charge_failure') wanted.receivables.add(d.id);
    if (d.input.kind === 'fund_recovery') {
      const target = id(x.targetId);
      const group = paid.get(target) ?? [];
      group.push(d);
      paid.set(target, group);
    }
  }
  function select(table: string, r: Row) {
    const key = r.id ?? '';
    switch (table) {
      case 'legacy_settlements':
        addSource(r);
        break;
      case 'operations':
        if (r.command_type?.startsWith('finance.legacy.')) put(ops, id(r.operation_id), r);
        break;
      case 'audit_events':
        if (r.entity_kind === 'legacy_settlements') put(audit, id(r.operation_id), r);
        break;
      case 'customers':
        wanted.customers.delete(key);
        break;
      case 'opening_cutovers':
        keep(table, r);
        break;
      case 'opening_receivable_origins':
        check(
          !charges.evidence.has(r.charge_evidence_sha256 ?? '') &&
            !charges.invoices.has(originKey(id(r.customer_id), r.legacy_reference!)),
        );
        break;
      case 'opening_funds_origins':
        check(!charges.receipts.has(originKey(r.source_namespace!, r.external_id!)));
        break;
      case 'accounts':
        if (wanted.accounts.has(key)) keep(table, r);
        break;
      case 'account_versions':
        if (has(wanted.accounts, r.account_id)) keep(table, r, 'account_id');
        break;
      case 'account_mapping_versions':
        if (wanted.mappings.has(key)) keep(table, r);
        break;
      case 'accounting_periods':
        if (wanted.periods.has(key)) keep(table, r);
        break;
      case 'accounting_period_locks':
        if (has(wanted.periods, r.period_id)) keep(table, r, 'period_id');
        break;
      case 'money_channel_versions':
        if (wanted.channelVersions.has(key)) keep(table, r);
        break;
      case 'tax_payable_mapping_versions':
        if (wanted.tax.has(key)) keep(table, r);
        break;
      case 'atomic_finance_groups':
        if (has(wanted.operations, r.operation_id)) {
          keep(table, r, 'operation_id');
          wanted.groups.add(key);
        }
        break;
      case 'financial_events': {
        if (has(wanted.groups, r.group_id) || sources.has(key)) {
          check(sources.get(key)?.eventId === key && has(wanted.groups, r.group_id));
          keep(table, r);
        } else if (
          r.template === 'P07' ||
          r.template === 'P08' ||
          r.template === 'P10' ||
          r.template === 'P11'
        ) {
          check(
            Object.keys(r).some(
              (k) =>
                k.endsWith('_id') && !['period_id', 'group_id', 'business_id'].includes(k) && r[k] !== null,
            ),
          );
        }
        if (wanted.receivables.size && ['P03', 'P04', 'P05', 'P07', 'P11'].includes(r.template ?? '')) {
          put(dated, id(key), { day: r.effective_on!, stamp: r.posted_at!, reference: key });
        }
        break;
      }
      case 'journal_entries':
        if (sources.has(r.event_id ?? '')) {
          check(sources.get(r.event_id!)!.eventId === r.event_id);
          keep(table, r, 'event_id');
          wanted.journals.add(key);
        }
        if (r.event_id && dated.has(r.event_id)) put(entries, id(key), r.event_id);
        break;
      case 'journal_lines':
        if (r.purpose?.startsWith('legacy_') || has(wanted.journals, r.entry_id)) {
          check(has(wanted.journals, r.entry_id));
          keep(table, r, 'entry_id');
        }
        if (has(wanted.receivables, r.receivable_id)) {
          const ref = id(r.receivable_id),
            event = dated.get(entries.get(id(r.entry_id)) ?? '');
          check(event);
          const list = changes.get(ref) ?? [];
          list.push({ ...event, amount: BigInt(r.debit_cents!) - BigInt(r.credit_cents!) });
          changes.set(ref, list);
        }
        break;
      case 'money_movements':
        if (sources.has(r.event_id ?? '')) {
          keep(table, r, 'event_id');
          wanted.evidence.add(id(r.evidence_id));
        }
        break;
      case 'external_money_evidence':
        if (wanted.evidence.has(key)) keep(table, r);
        if (charges.receipts.size)
          for (const namespace of [r.provider_namespace, r.id_namespace])
            check(!charges.receipts.has(originKey(namespace!, r.external_id!)));
        break;
      case 'funding_origins':
        if (r.payment_id === null && r.opening_root_id === null && r.customer_id !== null) {
          check(wanted.roots.has(key));
          keep(table, r);
        }
        break;
      case 'funding_partitions':
        if (has(wanted.roots, r.origin_id)) keep(table, r, 'origin_id');
        break;
      case 'receivable_items':
        if (r.invoice_id === null && r.opening_origin_id === null) {
          check(wanted.receivables.has(key));
          keep(table, r);
        }
        break;
      case 'customer_fund_lots':
        if (has(wanted.roots, r.origin_id) && r.unapplication_id === null) {
          check(wanted.lots.has(key));
          keep(table, r);
        }
        break;
      case 'fund_lot_range_consumptions':
        if (has(wanted.lots, r.fund_lot_id)) {
          if (!r.fund_application_id && !r.tip_realization_id)
            check(lotUse(sources.get(key)?.input.kind ?? ''));
          keep(table, r, 'fund_lot_id');
        } else if (
          !r.fund_application_id &&
          !r.tip_realization_id &&
          !r.service_refund_id &&
          !r.excess_return_id &&
          !r.collection_failure_component_id &&
          !r.clearing_decision_id
        )
          check(false);
        break;
      case 'fee_components':
        if (sources.has(r.event_id ?? '')) keep(table, r, 'event_id');
        break;
    }
  }
  return {
    batch(table: string, rows: readonly Row[]) {
      if (!tables.has(table)) return;
      const name = table.slice(table.indexOf('.') + 1);
      for (const row of rows) {
        check(row.business_id === business);
        select(name, row);
      }
    },
    hasRecords: () => sources.size > 0,
    finish() {
      check(wanted.customers.size === 0 && audit.size === ops.size);
      const seen = new Set<string>();
      for (const [op, r] of ops) {
        const a = audit.get(op);
        check(a);
        const key = id(a.entity_id);
        check(!seen.has(key));
        seen.add(key);
        verifyOperation(business, r, a, sources.get(key));
      }
      charges.finish();
      verifySettlementRanges(sources);
      for (const d of sources.values()) {
        check(seen.has(d.id));
        verifyLegacyLedger(ledger, d);
        if (wanted.lots.has(d.id)) {
          const spans = ledger.group('fund_lot_range_consumptions', 'fund_lot_id', d.id).map((r) => {
            const first = BigInt(r.first_cent!),
              last = BigInt(r.last_cent!);
            check(first >= BigInt(d.review.firstCent) && last <= BigInt(d.review.lastCent) && first <= last);
            return { first, last };
          });
          disjoint(spans);
        }
        if (wanted.receivables.has(d.id))
          verifyDebt(d, changes.get(d.id) ?? [], paid.get(d.id) ?? [], sources);
      }
      return Object.freeze({
        references: wanted.roots.size,
        adjustments: sources.size - wanted.roots.size,
        retired: ops.size - sources.size,
      });
    },
  };
}
