import 'server-only';
import { check, field, hash, json, object, type History, type Row } from './clearing-history.ts';

type Change = {
  event: string;
  date: string;
  order: bigint;
  part: bigint;
  cents: bigint;
  mapping: string | null;
};
type Add = (
  cause: string,
  key: unknown,
  event: unknown,
  account: unknown,
  cents: bigint,
  mapping?: unknown,
) => void;
const compare = <T extends string | bigint>(a: T, b: T) => (a < b ? -1 : a > b ? 1 : 0);
const amount = (r: Row, name = 'cents') => BigInt(field(r, name));
const delta = (r: Row) => (r.action === 'classify' ? 1n : -1n) * amount(r);
const fixed = (h: History, id: unknown) => h.get('account_mapping_versions', id).account_id;
const taxKey = (jurisdiction: string) => 'jurisdiction.' + jurisdiction;

function taxChanges(h: History, add: Add) {
  function record(event: unknown, account: unknown, jurisdiction: string, cents: bigint) {
    add('tax_payable_settlement', taxKey(jurisdiction), event, account, cents);
  }
  for (const line of h.rows('invoice_tax_payable_movements'))
    record(line.event_id, line.account_id, field(line, 'jurisdiction'), amount(line));
  for (const credit of h.rows('invoice_credits')) {
    if (amount(credit, 'tax_cents') <= 0n) continue;
    const source = h.get('invoice_tax_payable_movements', credit.original_tax_movement_id);
    for (const event of h.linked('financial_events', 'invoice_credit_id', credit.id))
      record(event.id, credit.tax_account_id, field(source, 'jurisdiction'), -amount(credit, 'tax_cents'));
  }
  for (const tip of h.rows('tip_realizations')) {
    if (amount(tip, 'tax_cents') <= 0n) continue;
    const taxes = (event: Row, cents: bigint) =>
      record(event.id, tip.tax_account_id, field(tip, 'jurisdiction'), cents);
    const restored = tip.restored_settlement_component_id;
    const events = restored
      ? h
          .linked(
            'financial_events',
            'collection_failure_settlement_id',
            h.get('collection_failure_settlement_components', restored).settlement_id,
          )
          .filter((e) => e.template === 'P11' && e.template_version === '3')
      : h
          .linked('financial_events', 'tip_realization_id', tip.id)
          .filter((e) => e.template === 'P03' || e.template === 'P06');
    for (const event of events) taxes(event, amount(tip, 'tax_cents'));
    for (const row of h.linked('tip_returns', 'tip_realization_id', tip.id)) {
      for (const event of h.linked('financial_events', 'tip_return_id', row.id)) {
        if (event.template === 'P10' && amount(row, 'tax_cents') > 0n)
          taxes(event, -amount(row, 'tax_cents'));
      }
    }
    for (const row of h.linked('collection_failure_components', 'tip_realization_id', tip.id)) {
      if (amount(row, 'tax_cents') > 0n)
        for (const event of h.linked('financial_events', 'collection_failure_id', row.collection_failure_id))
          taxes(event, -amount(row, 'tax_cents'));
    }
  }
}

function supplierCosts(h: History, add: Add) {
  const purposes = new Set(['expense_cost', 'supplier_bill_cost', 'unclassified_expense_target']);
  for (const line of h.rows('journal_lines')) {
    if (!purposes.has(line.purpose ?? '') || !line.fixed_mapping_id || amount(line, 'debit_cents') <= 0n)
      continue;
    const account = h.get('accounts', line.account_id);
    if (account.account_type !== 'expense' || account.control_kind !== null) continue;
    const event = h.get('journal_entries', line.entry_id).event_id;
    add(
      'supplier_refund_cost',
      line.id,
      event,
      account.id,
      amount(line, 'debit_cents'),
      line.fixed_mapping_id,
    );
    if (line.purpose !== 'unclassified_expense_target') continue;
    for (const original of h.linked('unclassified_outflow_resolutions', 'event_id', event)) {
      for (const correction of h.linked('unclassified_outflow_resolutions', 'reverses_id', original.id)) {
        check(correction.action === 'reverse' && correction.cause === 'ordinary_expense');
        add(
          'supplier_refund_cost',
          line.id,
          correction.event_id,
          account.id,
          -amount(correction),
          line.fixed_mapping_id,
        );
      }
    }
  }
}

function transfers(h: History, add: Add) {
  for (const leg of h.rows('business_transfer_legs')) {
    if (
      !['dispatch', 'arrival', 'return'].includes(leg.kind ?? '') ||
      leg.unclassified_dispatch_resolution_id !== null
    )
      continue;
    for (const e of h.linked('financial_events', 'business_transfer_leg_id', leg.id)) {
      add(
        'transfer_arrival',
        leg.transfer_id,
        e.id,
        fixed(h, leg.transit_mapping_id),
        (leg.kind === 'dispatch' ? 1n : -1n) * amount(leg, 'gross_cents'),
        leg.transit_mapping_id,
      );
    }
  }
  for (const entry of h.rows('unclassified_transfer_dispatch_resolutions')) {
    const r = h.get('unclassified_outflow_resolutions', entry.id);
    add(
      'transfer_arrival',
      entry.transfer_id,
      r.event_id,
      fixed(h, entry.transit_mapping_id),
      delta(r),
      entry.transit_mapping_id,
    );
  }
}

function timeline(h: History, causes: ReadonlySet<string>) {
  const changes = new Map<string, Change[]>();
  const identity = (cause: string, key: string, account: string) => JSON.stringify([cause, key, account]);
  const add: Add = (cause, key, event, account, cents, mapping = null) => {
    if (!causes.has(cause)) return;
    check(
      typeof key === 'string' &&
        typeof event === 'string' &&
        typeof account === 'string' &&
        (mapping === null || typeof mapping === 'string'),
    );
    const e = h.get('financial_events', event),
      id = identity(cause, key, account);
    const updates = changes.get(id) ?? [];
    updates.push({
      event,
      date: field(e, 'effective_on'),
      order: h.sequence(event),
      part: amount(e, 'event_sequence'),
      cents,
      mapping,
    });
    changes.set(id, updates);
  };
  for (const item of h.rows('opening_posted_components')) {
    const tax = item.source_kind === 'tax_liability',
      debt = item.source_kind === 'debt';
    if (!tax && !debt) continue;
    const event = h.get('opening_cutovers', item.cutover_id).event_id;
    const net = amount(item, 'credit_cents') - amount(item, 'debit_cents');
    if (tax) {
      const jurisdiction = object(object(object(json(item, 'basis')).source).detail).jurisdiction;
      check(typeof jurisdiction === 'string');
      add('tax_payable_settlement', taxKey(jurisdiction), event, item.account_id, net);
    } else add('debt_principal', item.id, event, item.account_id, net);
  }
  if (causes.has('tax_payable_settlement')) taxChanges(h, add);
  if (causes.has('transfer_arrival')) transfers(h, add);
  if (causes.has('supplier_refund_cost')) supplierCosts(h, add);
  for (const d of h.rows('clearing_decisions')) {
    const source = d.reverses_id ?? d.id;
    if (d.kind === 'claim')
      add(
        'supplier_refund_claim',
        source,
        d.event_id,
        fixed(h, d.holding_mapping_id),
        delta(d),
        d.holding_mapping_id,
      );
    if (d.cause === 'borrowing' || d.cause === 'debt_principal') {
      add(
        'debt_principal',
        d.cause === 'borrowing' ? source : d.target_id,
        d.event_id,
        fixed(h, d.target_mapping_id),
        d.cause === 'borrowing' ? delta(d) : -delta(d),
      );
    } else if (d.cause === 'tax_payable_settlement') {
      const source = h.get('tax_payable_mapping_versions', d.jurisdiction_mapping_id);
      add(d.cause, taxKey(field(source, 'jurisdiction')), d.event_id, source.account_id, -delta(d));
    } else if (
      ['supplier_refund_claim', 'supplier_refund_cost', 'transfer_arrival'].includes(d.cause ?? '')
    ) {
      add(
        field(d, 'cause'),
        d.target_id,
        d.event_id,
        fixed(h, d.target_mapping_id),
        -delta(d),
        d.target_mapping_id,
      );
    }
  }
  for (const entries of changes.values())
    entries.sort(
      (a, b) =>
        compare(a.order, b.order) ||
        compare(a.part, b.part) ||
        compare(a.cents, b.cents) ||
        compare(a.mapping ?? '', b.mapping ?? ''),
    );
  return (cause: string, key: string, account: string) => changes.get(identity(cause, key, account)) ?? [];
}

// Commit order determines which facts were known. Effective dates determine
// when the owner could use them. A backdated change must leave every later
// balance nonnegative, including scheduled payments entered in advance.
function availableAt(entries: readonly Change[], day: string) {
  const dates = new Map<string, bigint>();
  for (const entry of entries) {
    const key = entry.date < day ? day : entry.date;
    dates.set(key, (dates.get(key) ?? 0n) + entry.cents);
  }
  let balance = 0n,
    available = dates.get(day) ?? 0n;
  for (const d of [...dates.keys()].sort()) {
    balance += dates.get(d)!;
    if (balance < available) available = balance;
  }
  return available;
}

export function verifyClearingCapacity(h: History) {
  const decisions = h.rows('clearing_decisions'),
    causes = new Set(decisions.map((d) => field(d, 'cause')));
  if (causes.has('borrowing')) causes.add('debt_principal');
  if (decisions.some((d) => d.kind === 'claim')) causes.add('supplier_refund_claim');
  if (!decisions.length) return;
  const select = timeline(h, causes);
  for (const d of decisions) {
    const review = object(json(d, 'review')),
      undo = d.action === 'reverse';
    const returned = undo && (d.cause === 'borrowing' || d.kind === 'claim');
    const cause = returned
      ? d.kind === 'claim'
        ? 'supplier_refund_claim'
        : 'debt_principal'
      : field(d, 'cause');
    if (
      !returned &&
      (undo ||
        ![
          'debt_principal',
          'tax_payable_settlement',
          'supplier_refund_claim',
          'supplier_refund_cost',
          'transfer_arrival',
        ].includes(cause))
    ) {
      check(review.targetSha256 === null);
      continue;
    }
    const day =
      undo || d.kind === 'claim'
        ? field(d, 'effective_on')
        : field(h.get('unclassified_money_items', d.item_id), 'actual_on');
    let target = field(d, returned ? 'reverses_id' : 'target_id');
    const account = object(returned && d.kind === 'claim' ? review.holding : review.target).id;
    check(typeof account === 'string');
    if (cause === 'tax_payable_settlement') {
      const version = h.get('tax_payable_mapping_versions', target);
      check(target === d.jurisdiction_mapping_id && field(version, 'effective_from') <= day);
      target = taxKey(field(version, 'jurisdiction'));
    } else if (cause === 'transfer_arrival') {
      const deposit = h.get('unclassified_money_items', d.item_id);
      check(
        h.get('money_channel_versions', deposit.channel_version_id).channel_id ===
          h.get('business_money_transfers', target).destination_channel_id,
      );
    }
    const ordinal = h.sequence(d.event_id);
    const before = select(cause, target, account).filter((x) => x.order < ordinal);
    const available = availableAt(before, day);
    check(
      available >= amount(d) &&
        review.targetSha256 === hash(before.map((x) => [x.event, x.date, String(x.cents), x.mapping])),
    );
    if (!undo) {
      const mapping = before.find((x) => x.mapping)?.mapping;
      check((!mapping || mapping === d.target_mapping_id) && String(available) === review.capacityCents);
    }
  }
}
