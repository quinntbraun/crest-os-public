import { unclassifiedSourceRow } from './unclassified-source-context.ts';
import { ownerMixedFeeSourceInventory } from './owner-mixed-fee-source-columns.ts';
import { ownerActualReturnBusinessSourceInventory } from './owner-actual-return-source-columns.ts';
import { ownerOpeningBusinessSourceInventory } from './owner-opening-source-columns.ts';
import {
  verifyOwnerOpeningFundingSourceIntegrity,
  verifyOwnerActualReturnFundingSourceIntegrity,
} from './owner-funding-source-integrity.ts';
import {
  verifyOwnerOpeningSettlementSourceIntegrity,
  verifyOwnerActualReturnSettlementSourceIntegrity,
} from './owner-settlement-source-integrity.ts';
// Offline reconstruction of P21v4 and its retained original settlement sources.
// Internal consistency only; no posting authority, current selectors or repair.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  customerUuid,
  customerDate,
  customerInstant,
  customerVersion,
} from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { ownerReturnBusinessSourceInventory } from './owner-return-source-columns.ts';
import { parseOwnerCapitalReturnReversalResult } from './owner-capital-return-reversal-contract.ts';
import { verifyOwnerReturnSettlementSourceIntegrity } from './owner-settlement-source-integrity.ts';
import { verifyOwnerReturnFundingSourceIntegrity } from './owner-funding-source-integrity.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';
import { feeSourceJsonb } from './fee-source-hashes.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
function require(value: unknown): asserts value {
  if (!value) throw Error('OWNER_RETURN_SOURCE_INTEGRITY_REQUIRED');
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
function json(value: string | null | undefined) {
  require(typeof value === 'string');
  return parseRecoveryJson(value);
}
function cents(value: string | null | undefined) {
  require(
    typeof value === 'string' &&
      /^(0|[1-9][0-9]{0,18})$/.test(value) &&
      BigInt(value) <= 9223372036854775807n,
  );
  return BigInt(value);
}
const digest = (value: unknown) => createHash('sha256').update(feeSourceJsonb(value), 'utf8').digest('hex');
function verifySources(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
  opening: boolean,
  actualReturn = false,
  options: Readonly<{ allowMixedFees?: boolean }> = {},
) {
  require(!options.allowMixedFees || actualReturn);
  const inventory = ownerMixedFeeSourceInventory(
      actualReturn
        ? ownerActualReturnBusinessSourceInventory
        : opening
          ? ownerOpeningBusinessSourceInventory
          : ownerReturnBusinessSourceInventory,
      options.allowMixedFees,
    ),
    count = inventory.length;
  require(
    (actualReturn
      ? opening &&
        (capture.profile === 'crest.owner-actual-return-business-candidate.v1' ||
          capture.profile === 'crest.current-business-rows.v15')
      : capture.profile ===
          (opening
            ? 'crest.owner-opening-business-candidate.v1'
            : 'crest.owner-return-business-candidate.v1') ||
        (opening && capture.profile === 'crest.current-business-rows.v14')) &&
      customerUuid(capture.businessId) &&
      capture.sources.length === count,
  );
  const sources = new Map(capture.sources.map((source) => [source.source, source]));
  require(sources.size === count);
  for (const descriptor of inventory) {
    const source = sources.get(descriptor.source);
    require(source && isDeepStrictEqual(source.columns, descriptor.columns));
    for (const row of source.rows)
      require(
        (source.source === 'crest.businesses' ? row.id : row.business_id) === capture.businessId &&
          isDeepStrictEqual(Object.keys(row).sort(), [...source.columns].sort()),
      );
  }
  const settlementsProof = actualReturn
      ? verifyOwnerActualReturnSettlementSourceIntegrity(capture, options)
      : (opening ? verifyOwnerOpeningSettlementSourceIntegrity : verifyOwnerReturnSettlementSourceIntegrity)(
          capture,
        ),
    fundingProof = actualReturn
      ? verifyOwnerActualReturnFundingSourceIntegrity(capture, options)
      : (opening ? verifyOwnerOpeningFundingSourceIntegrity : verifyOwnerReturnFundingSourceIntegrity)(
          capture,
        );
  const rows = (name: string) => {
    const source = sources.get(name.startsWith('crest') ? name : 'crest.' + name);
    require(source);
    return source.rows;
  };
  function index(name: string, key = 'id') {
    const result = new Map<string, Row>();
    for (const row of rows(name)) {
      const id = text(row, key);
      require(customerUuid(id) && !result.has(id));
      result.set(id, row);
    }
    return result;
  }
  function get(map: Map<string, Row>, id: string | null | undefined) {
    require(typeof id === 'string');
    const row = map.get(id);
    require(row);
    return row;
  }
  const corrections = index('owner_capital_return_reversals'),
    settlements = index('owner_settlements'),
    events = index('financial_events'),
    groups = index('atomic_finance_groups'),
    operations = index('crest_private.operations', 'operation_id'),
    custody = index('owner_custody_movements'),
    ranges = index('owner_custody_range_movements'),
    capital = index('owner_contribution_movements'),
    consumptions = index('owner_custody_consumptions'),
    channels = index('money_channel_versions'),
    lots = index('owner_custody_lots'),
    entries = index('journal_entries'),
    audits = rows('crest_private.audit_events');
  const select = (values: Iterable<Row>, key: string, id: string) =>
      [...values].filter((row) => row[key] === id),
    only = (values: readonly Row[]) => {
      require(values.length === 1);
      return values[0]!;
    };
  function precedes(a: Row, b: Row, opening = false) {
    const x = get(groups, a.group_id),
      y = get(groups, b.group_id);
    require(
      customerDate(a.effective_on) &&
        customerDate(b.effective_on) &&
        customerVersion(x.commit_sequence) &&
        customerVersion(y.commit_sequence) &&
        customerVersion(a.event_sequence) &&
        customerVersion(b.event_sequence),
    );
    require(
      text(a, 'effective_on') < text(b, 'effective_on') ||
        (a.effective_on === b.effective_on &&
          (opening ||
            BigInt(text(x, 'commit_sequence')) < BigInt(text(y, 'commit_sequence')) ||
            (x.id === y.id && BigInt(text(a, 'event_sequence')) < BigInt(text(b, 'event_sequence'))))),
    );
  }
  function bounded(child: Row, original: Row) {
    const from = cents(child.offset_cents),
      amount = cents(child.cents),
      start = cents(original.offset_cents);
    require(amount > 0n && from >= start && from + amount <= start + cents(original.cents));
  }
  const seen = new Set<string>();
  let posted = 0,
    retired = 0;
  for (const c of corrections.values()) {
    const id = text(c, 'id'),
      s = get(settlements, c.original_settlement_id),
      e = only(select(events.values(), 'owner_capital_return_reversal_id', id)),
      original = only(select(events.values(), 'owner_settlement_id', text(s, 'id'))),
      g = get(groups, e.group_id),
      op = get(operations, c.operation_id),
      v = get(channels, s.channel_version_id),
      m = only(select(custody.values(), 'event_id', text(e, 'id'))),
      period = only(rows('accounting_periods').filter((p) => p.id === e.period_id)),
      reason = text(c, 'reason'),
      amount = cents(c.cents);
    require(
      s.kind === 'capital_return' &&
        c.correction_kind === 'erroneous_no_movement' &&
        c.confirmed === 'true' &&
        amount > 0n &&
        amount <= cents(s.cents) &&
        c.original_external_evidence_id === s.external_evidence_id,
    );
    require(
      customerUuid(c.created_by) &&
        op.actor_id === c.created_by &&
        op.created_by === c.created_by &&
        op.command_type === 'finance.owner.capital_return_reversal' &&
        op.state === 'committed' &&
        op.schema_version === '1' &&
        op.result_schema_version === '1' &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        customerUuid(op.recovery_epoch),
    );
    require(
      customerDate(c.actual_on) &&
        c.actual_on >= '1900-01-01' &&
        customerInstant(c.created_at) &&
        customerInstant(e.posted_at) &&
        customerInstant(op.created_at) &&
        customerInstant(op.committed_at) &&
        op.created_at <= c.created_at &&
        c.created_at <= e.posted_at &&
        e.posted_at <= op.committed_at &&
        e.effective_on === c.actual_on &&
        e.template === 'P21' &&
        e.template_version === '4' &&
        e.event_sequence === '1' &&
        e.zero_effect_reason === null,
    );
    require(
      g.operation_id === op.operation_id &&
        g.created_by === c.created_by &&
        g.recovery_epoch === op.recovery_epoch &&
        customerVersion(g.commit_sequence) &&
        select(events.values(), 'group_id', text(g, 'id')).length === 1,
    );
    precedes(original, e);
    for (const key of Object.keys(e))
      if (
        key.endsWith('_id') &&
        !['id', 'business_id', 'group_id', 'period_id', 'owner_capital_return_reversal_id'].includes(key)
      )
        require(e[key] === null);
    require(
      period.time_zone === e.time_zone &&
        text(period, 'starts_on') <= c.actual_on &&
        c.actual_on <= text(period, 'through_on') &&
        customerVersion(e.period_generation, true) &&
        BigInt(e.period_generation) % 2n === 0n &&
        e.reopened_generation === (e.period_generation === '0' ? null : e.period_generation) &&
        (e.period_generation === '0' ||
          rows('accounting_period_locks').some(
            (l) =>
              l.period_id === e.period_id && l.generation === e.period_generation && l.state === 'reopened',
          )),
    );
    require(
      m.cause === 'capital_return_reversal' &&
        m.direction === 'increase' &&
        m.flow === 'noncash_designation' &&
        m.cents === c.cents &&
        m.channel_version_id === v.id &&
        m.channel_id === v.channel_id &&
        m.account_id === v.account_id &&
        m.owner_actor_id === s.owner_actor_id &&
        m.evidence_id === null &&
        m.opening_component_id === null,
    );
    for (const name of [
      'money_movements',
      'owner_contribution_lots',
      'owner_obligations',
      'owner_funding_splits',
    ])
      require(!rows(name).some((r) => r.event_id === e.id));
    require(
      !select(lots.values(), 'movement_id', text(m, 'id')).length &&
        !select(consumptions.values(), 'movement_id', text(m, 'id')).length,
    );
    const reference = {
        operationId: text(op, 'operation_id'),
        recoveryEpoch: text(op, 'recovery_epoch'),
        reversalId: id,
      },
      receipt = {
        schemaVersion: 1,
        kind: c.correction_kind,
        businessId: capture.businessId,
        operationId: op.operation_id,
        reversalId: id,
        originalSettlementId: s.id,
        eventId: e.id,
        actualOn: c.actual_on,
        cents: c.cents,
        custodySlices: json(c.custody_slices),
        contributionSlices: json(c.contribution_slices),
        originalExternalEvidenceId: c.original_external_evidence_id,
        evidenceDisposition: 'erroneous_no_movement',
        evidence: json(c.evidence),
        reason,
        confirmed: true,
      };
    const parsed = parseOwnerCapitalReturnReversalResult(
      { state: 'committed', receipt },
      capture.businessId,
      reference,
    );
    require(parsed.state === 'committed' && isDeepStrictEqual(json(op.result), receipt));
    const selectedCustody = select(ranges.values(), 'source_return_reversal_id', id),
      selectedCapital = select(capital.values(), 'source_return_reversal_id', id);
    require(
      selectedCustody.length === parsed.receipt.custodySlices.length &&
        selectedCapital.length === parsed.receipt.contributionSlices.length,
    );
    for (const slice of parsed.receipt.custodySlices) {
      const r = only(
          selectedCustody.filter(
            (r) =>
              r.restoration_of_id === slice.originalMovementId &&
              r.offset_cents === slice.offsetCents &&
              r.cents === slice.cents,
          ),
        ),
        parent = get(ranges, r.restoration_of_id);
      require(
        r.kind === 'restore' &&
          r.source_consumption_id === null &&
          r.event_id === e.id &&
          r.movement_id === m.id &&
          parent.kind === 'consume' &&
          get(events, parent.event_id).owner_settlement_id === s.id &&
          r.lot_id === parent.lot_id &&
          r.channel_id === parent.channel_id &&
          r.owner_actor_id === parent.owner_actor_id &&
          r.account_id === parent.account_id &&
          r.channel_id === m.channel_id &&
          r.owner_actor_id === m.owner_actor_id &&
          r.account_id === m.account_id,
      );
      bounded(r, parent);
      precedes(get(events, parent.event_id), e);
    }
    for (const slice of parsed.receipt.contributionSlices) {
      const r = only(
          selectedCapital.filter(
            (r) =>
              r.restoration_of_id === slice.originalMovementId &&
              r.offset_cents === slice.offsetCents &&
              r.cents === slice.cents,
          ),
        ),
        parent = get(capital, r.restoration_of_id);
      require(
        r.kind === 'capital_return_restore' &&
          parent.kind === 'capital_return' &&
          r.event_id === e.id &&
          get(events, parent.event_id).owner_settlement_id === s.id &&
          r.contribution_lot_id === parent.contribution_lot_id &&
          r.owner_actor_id === parent.owner_actor_id &&
          r.account_id === parent.account_id &&
          r.account_id === s.account_id &&
          r.owner_actor_id === s.owner_actor_id &&
          r.source_consumption_id === null &&
          r.source_correction_id === null &&
          r.source_correction_consumption_id === null &&
          r.obligation_offset_cents === null,
      );
      bounded(r, parent);
      precedes(get(events, parent.event_id), e);
    }
    const entry = only(select(entries.values(), 'event_id', text(e, 'id'))),
      lines = select(rows('journal_lines'), 'entry_id', text(entry, 'id'));
    require(entry.entry_sequence === '1' && lines.length === 2);
    const credit = only(lines.filter((l) => l.purpose === 'owner_capital_return_restore')),
      debit = only(lines.filter((l) => l.purpose === 'owner_capital_return_restore_custody'));
    require(
      credit.account_id === s.account_id &&
        credit.fixed_mapping_id === s.mapping_id &&
        credit.debit_cents === '0' &&
        credit.credit_cents === c.cents &&
        debit.account_id === v.account_id &&
        debit.custody_movement_id === m.id &&
        debit.debit_cents === c.cents &&
        debit.credit_cents === '0',
    );
    for (const line of lines)
      for (const key of Object.keys(line))
        if (
          key.endsWith('_id') &&
          ![
            'id',
            'business_id',
            'entry_id',
            'account_id',
            line === credit ? 'fixed_mapping_id' : 'custody_movement_id',
          ].includes(key)
        )
          require(line[key] === null);
    require(
      op.payload_hash ===
        digest([
          op.command_type,
          1,
          capture.businessId,
          c.created_by,
          op.recovery_epoch,
          id,
          s.id,
          c.actual_on,
          c.correction_kind,
          json(c.custody_slices),
          json(c.contribution_slices),
          json(c.evidence),
          reason,
          true,
        ]),
    );
    const audit = verifyRetainedFinancialSourceAudit(
      audits,
      op,
      'owner_capital_return_reversals',
      id,
      'record',
      reason,
      receipt,
    );
    require(text(audit, 'recorded_at') >= text(e, 'posted_at'));
    seen.add(text(op, 'operation_id'));
    posted++;
  }
  for (const r of ranges.values()) {
    const m = get(custody, r.movement_id);
    require(
      r.event_id === m.event_id &&
        r.channel_id === m.channel_id &&
        r.account_id === m.account_id &&
        r.owner_actor_id === m.owner_actor_id &&
        cents(r.cents) > 0n,
    );
    if (r.kind === 'consume') {
      const x = get(consumptions, r.source_consumption_id),
        lot = get(lots, r.lot_id),
        incoming = get(custody, lot.movement_id);
      require(
        r.restoration_of_id === null &&
          r.source_return_reversal_id === null &&
          m.direction === 'decrease' &&
          r.lot_id === x.lot_id &&
          r.movement_id === x.movement_id &&
          r.offset_cents === x.offset_cents &&
          r.cents === x.cents &&
          cents(r.offset_cents) + cents(r.cents) <= cents(lot.cents) &&
          incoming.direction === 'increase' &&
          incoming.channel_id === m.channel_id &&
          incoming.account_id === m.account_id &&
          incoming.owner_actor_id === m.owner_actor_id,
      );
      precedes(get(events, incoming.event_id), get(events, m.event_id), incoming.cause === 'opening');
    } else require(r.kind === 'restore' && corrections.has(text(r, 'source_return_reversal_id')));
  }
  for (const x of consumptions.values())
    require(select(ranges.values(), 'source_consumption_id', text(x, 'id')).length === 1);
  for (const r of capital.values()) {
    if (r.kind === 'identification_reverse') {
      const retained = unclassifiedSourceRow(capture, 'crest.owner_contribution_movements', r);
      const id = retained?.row.clearing_decision_id;
      require(customerUuid(id));
      const source = unclassifiedSourceRow(capture, 'crest.clearing_decisions', { id })?.row;
      require(
        source &&
          source.kind === 'inflow' &&
          source.action === 'reverse' &&
          source.cause === 'owner_contribution' &&
          source.event_id === r.event_id &&
          source.reverses_id === r.contribution_lot_id &&
          source.target_id === r.owner_actor_id &&
          r.source_return_reversal_id === null &&
          r.source_correction_id === null &&
          r.restoration_of_id === null &&
          r.source_consumption_id === null,
      );
      continue;
    }
    require(
      ['capital_return', 'conversion', 'conversion_restore', 'capital_return_restore'].includes(
        text(r, 'kind'),
      ),
    );
    if (r.kind === 'capital_return_restore') require(corrections.has(text(r, 'source_return_reversal_id')));
    else require(r.source_return_reversal_id === null);
  }
  for (const collection of [ranges, capital]) {
    const restored = [...collection.values()].filter((r) => r.source_return_reversal_id !== null);
    for (let i = 0; i < restored.length; i++) {
      const a = restored[i]!;
      require(
        corrections.has(text(a, 'source_return_reversal_id')) &&
          a.kind === (collection === ranges ? 'restore' : 'capital_return_restore'),
      );
      for (let j = 0; j < i; j++) {
        const b = restored[j]!;
        require(
          a.restoration_of_id !== b.restoration_of_id ||
            cents(a.offset_cents) >= cents(b.offset_cents) + cents(b.cents) ||
            cents(b.offset_cents) >= cents(a.offset_cents) + cents(a.cents),
        );
      }
    }
  }
  for (const op of operations.values())
    if (
      ['finance.owner.capital_return_reversal', 'finance.owner.capital_return_reversal.retire'].includes(
        text(op, 'command_type'),
      )
    ) {
      if (!text(op, 'command_type').endsWith('.retire')) {
        require(seen.has(text(op, 'operation_id')));
        continue;
      }
      const raw = json(op.result);
      require(raw && typeof raw === 'object' && !Array.isArray(raw));
      const r = raw as Record<string, unknown>;
      require(
        customerUuid(r.originalEpoch) &&
          customerUuid(r.reversalId) &&
          op.state === 'committed' &&
          op.schema_version === '1' &&
          op.result_schema_version === '1' &&
          customerUuid(op.actor_id) &&
          op.actor_id === op.created_by &&
          op.origin === 'manual' &&
          op.import_row_id === null,
      );
      const ref = {
          operationId: text(op, 'operation_id'),
          recoveryEpoch: r.originalEpoch,
          reversalId: r.reversalId,
        },
        parsed = parseOwnerCapitalReturnReversalResult(
          { state: 'retired', receipt: r },
          capture.businessId,
          ref,
        );
      require(
        parsed.state === 'retired' &&
          parsed.receipt.reviewEpoch === op.recovery_epoch &&
          op.payload_hash === digest({ ...parsed.receipt, actorId: op.actor_id }) &&
          !select(groups.values(), 'operation_id', text(op, 'operation_id')).length &&
          !select(corrections.values(), 'operation_id', text(op, 'operation_id')).length,
      );
      verifyRetainedFinancialSourceAudit(
        audits,
        op,
        'operations',
        text(op, 'id'),
        'retire',
        parsed.receipt.reason,
        parsed.receipt,
      );
      retired++;
    }
  for (const e of events.values())
    if (e.owner_capital_return_reversal_id !== null)
      require(corrections.has(text(e, 'owner_capital_return_reversal_id')));
  return Object.freeze({
    profile: 'crest.supplied-owner-return-posting-sources.v1' as const,
    corrections: posted,
    retiredOriginals: retired,
    settlements: settlementsProof,
    fundingCorrections: fundingProof,
    pairedRestorationSourcesVerified: true as const,
    originalAccountContraVerified: true as const,
    originalEvidenceDispositionVerified: true as const,
    originalReceiptsPayloadsAndAuditsVerified: true as const,
    custodyConsumeMirrorsVerified: true as const,
    wholeLedgerCapacityReplayed: false as const,
    sourceAuthorizationVerified: false as const,
    assurance: 'internal_consistency_only' as const,
    completeBackup: false as const,
  });
}

export function verifyOwnerReturnSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return verifySources(capture, false);
}
export function verifyOwnerOpeningReturnSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return verifySources(capture, true);
}
export function verifyOwnerActualReturnCorrectionSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
  options: Readonly<{ allowMixedFees?: boolean }> = {},
) {
  return verifySources(capture, true, true, options);
}
