import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import type { LegacyReceipt } from './legacy-review.ts';
import { assertHistory as check, lotCreation, lotUse } from './legacy-range-history.ts';
import { customerUuid as uuid } from '../customer/customer-contract.ts';

export type LedgerIndex = {
  unique: (table: string, id: string) => Row;
  group: (table: string, key: string, value: string) => readonly Row[];
};
const text = (value: unknown) => {
  check(typeof value === 'string');
  return value;
};
function only(row: Row, keys: readonly string[]) {
  for (const [name, value] of Object.entries(row)) {
    if (name.endsWith('_id') && name !== 'business_id' && value !== null) check(keys.includes(name));
  }
}
function one(rows: readonly Row[]) {
  check(rows.length === 1);
  return rows[0]!;
}
const mappingPurpose: Readonly<Record<string, string>> = {
  legacy_ar: 'ar',
  legacy_funds: 'customer_funds',
  legacy_returns: 'returns',
  legacy_discount: 'discount',
  legacy_tips: 'tips_revenue',
  legacy_fee: 'fee',
};
const byVersion = (rows: readonly Row[], at: string) =>
  rows
    .filter((x) => text(x.created_at) <= at)
    .sort((a, b) => (BigInt(text(a.version)) > BigInt(text(b.version)) ? -1 : 1))[0];
function verifyMovement(ledger: LedgerIndex, d: LegacyReceipt) {
  const { money: m } = d.review,
    proof = d.input.money;
  const transfers = ledger.group('money_movements', 'event_id', d.id);
  if (!m) {
    check(!proof && transfers.length === 0);
    return null;
  }
  const move = one(transfers),
    evidence = ledger.unique('external_money_evidence', text(move.evidence_id));
  const channel = ledger.unique('money_channel_versions', m.versionId);
  check(
    proof &&
      channel.channel_id === m.channelId &&
      channel.account_id === m.accountId &&
      channel.label === m.label &&
      channel.kind === m.kind &&
      (channel.provider_namespace ?? 'physical_cash') === m.providerNamespace &&
      channel.active === 'true' &&
      (channel.ownership_scope === 'dedicated_business' ||
        channel.ownership_scope === 'physical_business_cash') &&
      text(channel.created_at) <= d.recordedAt &&
      text(channel.effective_from) <= d.input.effectiveOn,
  );
  check(
    move.signed_cents === m.signedCents &&
      move.account_id === m.accountId &&
      evidence.external_account_id === m.accountId &&
      evidence.signed_cents === m.signedCents &&
      evidence.provider_namespace === m.providerNamespace &&
      evidence.id_namespace === proof.idNamespace &&
      evidence.external_id === proof.externalId &&
      evidence.raw_reference === proof.rawReference &&
      evidence.normalization_rule === 'exact_case_v1' &&
      evidence.currency === 'USD' &&
      evidence.confirmed_on === d.input.effectiveOn &&
      evidence.zero_net_receipt_payment_id === null,
  );
  only(move, ['account_id', 'event_id', 'evidence_id']);
  check(uuid(move.id));
  return move.id;
}
function verifyPositions(ledger: LedgerIndex, d: LegacyReceipt) {
  const x = d.review,
    k = d.input.kind;
  check(x.rootId !== null);
  const partition = ledger.unique('funding_partitions', x.partitionId);
  check(partition.origin_id === x.rootId && partition.position === x.part);
  if (k === 'charge_failure') {
    const row = ledger.unique('receivable_items', d.id);
    check(
      row.original_cents === d.input.cents &&
        row.customer_id === x.customerId &&
        row.due_on === x.dueOn &&
        row.account_id === x.lines.find((l) => l.purpose === 'legacy_ar')?.accountId,
    );
    only(row, ['customer_id', 'account_id']);
  }
  if (lotCreation(k)) {
    const lot = ledger.unique('customer_fund_lots', d.id);
    const line = x.lines.find((l) => l.purpose === 'legacy_funds');
    check(
      line &&
        lot.original_cents === d.input.cents &&
        lot.customer_id === x.customerId &&
        lot.mapping_id === line.mappingId &&
        lot.account_id === line.accountId &&
        lot.origin_id === x.rootId &&
        lot.parent_partition_id === x.partitionId &&
        lot.opening_refundable_cents === null &&
        lot.opening_refund_evidence === null,
    );
    only(lot, ['origin_id', 'parent_partition_id', 'customer_id', 'account_id', 'mapping_id']);
  } else if (lotUse(k)) {
    const use = ledger.unique('fund_lot_range_consumptions', d.id);
    check(use.fund_lot_id === x.targetId && use.first_cent === x.firstCent && use.last_cent === x.lastCent);
    only(use, ['fund_lot_id']);
  }
}
function verifyFee(ledger: LedgerIndex, d: LegacyReceipt, id: string) {
  const proof = d.input.feeIdentity,
    money = d.review.money;
  const fee = one(ledger.group('fee_components', 'event_id', d.id));
  check(
    proof &&
      money &&
      fee.id === d.id &&
      fee.mode === 'embedded' &&
      fee.journal_line_id === id &&
      fee.cents === d.input.feeCents &&
      fee.expected_remaining_cents === fee.cents &&
      fee.provider_namespace === money.providerNamespace &&
      fee.economic_account_id === money.accountId &&
      fee.id_namespace === proof.namespace &&
      fee.external_id === proof.id &&
      fee.normalization_rule === 'exact_case_v1' &&
      fee.evidence_reference === proof.evidence.reference &&
      fee.evidence_sha256 === proof.evidence.sha256 &&
      fee.created_by === d.actorId &&
      fee.reason === d.input.reason,
  );
}
export function verifyLegacyLedger(ledger: LedgerIndex, d: LegacyReceipt) {
  const { review: x, input } = d;
  const cutover = ledger.unique('opening_cutovers', x.cutoverId);
  check(
    cutover.cutover_on === x.cutoverOn &&
      cutover.time_zone === x.timeZone &&
      cutover.approval_id === x.approvalId &&
      text(cutover.posted_at) <= d.recordedAt,
  );
  const groups = ledger.group('atomic_finance_groups', 'operation_id', d.operationId);
  if (x.rootId === null) {
    const origin = ledger.unique('funding_origins', d.id);
    check(
      origin.customer_id === x.customerId &&
        origin.cents === input.cents &&
        origin.currency === 'USD' &&
        !groups.length,
    );
    only(origin, ['customer_id']);
    const slots = ledger.group('funding_partitions', 'origin_id', d.id);
    check(slots.length === x.schedule.length && new Set(slots.map((s) => s.position)).size === slots.length);
    for (const p of slots) {
      const expected = x.schedule[Number(p.position) - 1];
      check(expected && p.first_cent === expected.firstCent && p.last_cent === expected.lastCent);
    }
    return;
  }
  const group = one(groups),
    event = ledger.unique('financial_events', d.id);
  const period = ledger.unique('accounting_periods', text(x.periodId));
  const locks = ledger
    .group('accounting_period_locks', 'period_id', text(x.periodId))
    .filter((l) => text(l.created_at) <= d.recordedAt);
  const gen = locks.reduce((n, l) => (BigInt(text(l.generation)) > n ? BigInt(text(l.generation)) : n), 0n);
  check(
    String(gen) === x.generation && !locks.some((l) => l.generation === x.generation && l.state === 'locked'),
  );
  check(
    period.time_zone === x.timeZone &&
      text(period.starts_on) <= input.effectiveOn &&
      text(period.through_on) >= input.effectiveOn &&
      group.created_by === d.actorId &&
      group.recovery_epoch === d.recoveryEpoch &&
      group.id === event.group_id &&
      d.recordedAt <= text(group.created_at) &&
      text(group.created_at) <= text(event.posted_at) &&
      event.event_sequence === '1' &&
      event.template_version === '1' &&
      event.zero_effect_reason === null &&
      event.template === x.template &&
      event.time_zone === x.timeZone &&
      event.effective_on === input.effectiveOn &&
      event.period_id === x.periodId &&
      event.period_generation === x.generation,
  );
  only(event, ['group_id', 'period_id']);
  const entry = one(ledger.group('journal_entries', 'event_id', d.id));
  const lines = ledger.group('journal_lines', 'entry_id', text(entry.id));
  check(entry.entry_sequence === '1' && lines.length === x.lines.length);
  const movement = verifyMovement(ledger, d);
  verifyPositions(ledger, d);
  const fees = ledger.group('fee_components', 'event_id', d.id);
  check(fees.length === Number(input.feeIdentity !== null));
  for (const plan of x.lines) {
    const l = one(lines.filter((row) => row.purpose === plan.purpose));
    const account = ledger.unique('accounts', plan.accountId);
    const version = byVersion(ledger.group('account_versions', 'account_id', plan.accountId), d.recordedAt);
    check(
      account.code === plan.code &&
        account.currency === 'USD' &&
        version &&
        version.active === 'true' &&
        version.version === plan.version &&
        version.name === plan.name,
    );
    if (plan.mappingId) {
      const m = ledger.unique('account_mapping_versions', plan.mappingId);
      check(
        m.purpose === mappingPurpose[plan.purpose] &&
          m.account_id === plan.accountId &&
          text(m.created_at) <= d.recordedAt &&
          text(m.effective_from) <= input.effectiveOn,
      );
    } else if (plan.purpose === 'legacy_tax') {
      const t = ledger.unique('tax_payable_mapping_versions', text(x.taxMappingId));
      check(
        t.account_id === plan.accountId &&
          t.jurisdiction === x.jurisdiction &&
          text(t.effective_from) <= input.effectiveOn &&
          text(t.created_at) <= d.recordedAt,
      );
    }
    check(
      l.account_id === plan.accountId &&
        l.debit_cents === plan.debitCents &&
        l.credit_cents === plan.creditCents &&
        l.fixed_mapping_id === plan.mappingId &&
        l.money_movement_id === (plan.purpose === 'legacy_money' ? movement : null) &&
        l.fund_lot_id ===
          (plan.purpose === 'legacy_funds' ? (lotCreation(input.kind) ? d.id : x.targetId) : null) &&
        l.receivable_id === (plan.purpose === 'legacy_ar' ? (x.targetId ?? d.id) : null),
    );
    only(l, [
      'entry_id',
      'account_id',
      'fixed_mapping_id',
      'money_movement_id',
      'fund_lot_id',
      'receivable_id',
    ]);
    if (l.purpose === 'legacy_fee') verifyFee(ledger, d, text(l.id));
  }
}
