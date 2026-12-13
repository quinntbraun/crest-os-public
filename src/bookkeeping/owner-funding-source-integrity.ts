import { unclassifiedSourceRow } from './unclassified-source-context.ts';
import { ownerMixedFeeSourceInventory } from './owner-mixed-fee-source-columns.ts';
import { ownerActualReturnBusinessSourceInventory } from './owner-actual-return-source-columns.ts';
import { verifyOwnerActualReturnSourceIntegrity } from './owner-actual-return-source-integrity.ts';
import { ownerOpeningBusinessSourceInventory } from './owner-opening-source-columns.ts';
import {
  verifyOpeningOwnerObligationSources,
  verifyActualReturnOpeningOwnerObligationSources,
} from './opening-owner-source-integrity.ts';
import { ownerReturnBusinessSourceInventory } from './owner-return-source-columns.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';
// Offline reconstruction of the held P21v3 family. No database callbacks,
// current-setting eligibility checks, repairs or posting authority originate here.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  customerUuid,
  customerInstant,
  customerDate,
  customerVersion,
} from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { ownerFundingBusinessSourceInventory } from './owner-funding-source-columns.ts';
import { feeSourceJsonb } from './fee-source-hashes.ts';
import { parseOwnerFundingCorrectionResult } from './owner-funding-correction-contract.ts';
import { parseOwnerFundingRestorationResult } from './owner-funding-restoration-contract.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
function require(value: unknown): asserts value {
  if (!value) throw Error('OWNER_FUNDING_SOURCE_INTEGRITY_REQUIRED');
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
const hash = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex'),
  digest = (value: unknown) => hash(feeSourceJsonb(value));
const compare = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b));
function verifySources(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
  returns: boolean,
  opening = false,
  actualReturn = false,
  options: Readonly<{ allowMixedFees?: boolean }> = {},
) {
  require(!options.allowMixedFees || actualReturn);
  const inventory = ownerMixedFeeSourceInventory(
      actualReturn
        ? ownerActualReturnBusinessSourceInventory
        : opening
          ? ownerOpeningBusinessSourceInventory
          : returns
            ? ownerReturnBusinessSourceInventory
            : ownerFundingBusinessSourceInventory,
      options.allowMixedFees,
    ),
    count = inventory.length;
  require(
    (actualReturn
      ? opening &&
        returns &&
        (capture.profile === 'crest.owner-actual-return-business-candidate.v1' ||
          capture.profile === 'crest.current-business-rows.v15')
      : capture.profile ===
          (opening
            ? 'crest.owner-opening-business-candidate.v1'
            : returns
              ? 'crest.owner-return-business-candidate.v1'
              : 'crest.owner-funding-business-candidate.v1') ||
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
  if (actualReturn) {
    verifyOwnerActualReturnSourceIntegrity(capture, options);
    verifyActualReturnOpeningOwnerObligationSources(capture, options);
  } else if (opening) verifyOpeningOwnerObligationSources(capture);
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
  function get(values: Map<string, Row>, id: string | null | undefined) {
    require(typeof id === 'string');
    const row = values.get(id);
    require(row);
    return row;
  }
  const corrections = index('owner_funding_corrections'),
    contributions = index('owner_contribution_lots'),
    obligations = index('owner_obligations'),
    splits = index('owner_funding_splits'),
    events = index('financial_events'),
    groups = index('atomic_finance_groups'),
    operations = index('crest_private.operations', 'operation_id'),
    accounts = index('accounts'),
    mappings = index('account_mapping_versions'),
    periods = index('accounting_periods'),
    movements = index('owner_contribution_movements'),
    consumptions = index('owner_funding_correction_consumptions');
  const entries = index('journal_entries'),
    lines = rows('journal_lines'),
    audits = rows('crest_private.audit_events'),
    select = (list: Iterable<Row>, key: string, id: string) => [...list].filter((row) => row[key] === id);
  function only(list: readonly Row[]) {
    require(list.length === 1);
    return list[0]!;
  }
  function eventFor(c: Row) {
    return only(select(events.values(), 'owner_funding_correction_id', text(c, 'id')));
  }
  function precedes(origin: Row, target: Row) {
    const e = get(events, origin.event_id),
      a = get(groups, e.group_id),
      b = get(groups, target.group_id);
    require(
      customerDate(e.effective_on) &&
        customerVersion(a.commit_sequence) &&
        customerVersion(e.event_sequence) &&
        e.effective_on <= text(target, 'effective_on') &&
        (e.effective_on !== target.effective_on ||
          (opening && e.template === 'P27') ||
          BigInt(text(a, 'commit_sequence')) < BigInt(text(b, 'commit_sequence')) ||
          (a.id === b.id && BigInt(text(e, 'event_sequence')) < BigInt(text(target, 'event_sequence')))),
    );
  }
  function sourceMapping(origin: Row, kind: 'contribution' | 'obligation') {
    const capital = kind === 'contribution';
    let mapping: string;
    const decision = capital
      ? unclassifiedSourceRow(capture, 'crest.owner_contribution_lots', origin)?.row.clearing_decision_id
      : null;
    if (decision) {
      const source = unclassifiedSourceRow(capture, 'crest.clearing_decisions', { id: decision })?.row;
      require(
        source &&
          source.id === origin.id &&
          source.kind === 'inflow' &&
          source.cause === 'owner_contribution' &&
          source.action === 'classify' &&
          source.event_id === origin.event_id &&
          source.target_id === origin.owner_actor_id &&
          source.cents === origin.cents &&
          origin.source_funding_split_id === null &&
          origin.source_actual_return_id === null &&
          origin.source_correction_id === null,
      );
      mapping = text(source, 'target_mapping_id');
    } else if (origin.source_funding_split_id !== null) {
      require(origin.source_correction_id === null);
      const split = get(splits, origin.source_funding_split_id);
      require(
        split.event_id === origin.event_id &&
          split.owner_actor_id === origin.owner_actor_id &&
          split.account_id === origin.account_id &&
          split.personal_cents === origin.cents &&
          split.personal_kind === (capital ? 'contribution' : 'reimbursement_due'),
      );
      mapping = text(split, 'mapping_id');
    } else if (actualReturn && capital && origin.source_actual_return_id !== null) {
      const parent = only(
        select(rows('owner_actual_capital_returns'), 'id', text(origin, 'source_actual_return_id')),
      );
      require(
        parent.contribution_lot_id === origin.id &&
          parent.owner_actor_id === origin.owner_actor_id &&
          parent.contribution_account_id === origin.account_id &&
          parent.cents === origin.cents &&
          only(select(events.values(), 'owner_actual_capital_return_id', text(parent, 'id'))).id ===
            origin.event_id &&
          origin.source_correction_id === null,
      );
      mapping = text(parent, 'contribution_mapping_id');
    } else {
      const parent = get(corrections, origin.source_correction_id);
      require(
        parent.kind === (capital ? 'obligation_to_contribution' : 'contribution_to_obligation') &&
          parent[capital ? 'result_contribution_id' : 'result_obligation_id'] === origin.id &&
          parent[capital ? 'contribution_account_id' : 'payable_account_id'] === origin.account_id &&
          parent.owner_actor_id === origin.owner_actor_id &&
          parent[capital ? 'new_contribution_cents' : 'cents'] === origin.cents &&
          eventFor(parent).id === origin.event_id,
      );
      mapping = text(parent, capital ? 'contribution_mapping_id' : 'payable_mapping_id');
    }
    const recorded = get(mappings, mapping);
    require(
      recorded.account_id === origin.account_id &&
        recorded.purpose === (capital ? 'owner_contribution' : 'due_owner'),
    );
    return mapping;
  }
  const auditFor = (op: Row, entity: string, id: string, action: string, reason: string, receipt: unknown) =>
    verifyRetainedFinancialSourceAudit(audits, op, entity, id, action, reason, receipt);

  let forward = 0,
    inverse = 0,
    retired = 0;
  const seen = new Set<string>();
  for (const c of corrections.values()) {
    const conversion = c.kind === 'contribution_to_obligation';
    require(conversion || c.kind === 'obligation_to_contribution');
    const e = eventFor(c),
      g = get(groups, e.group_id),
      op = get(operations, c.operation_id),
      period = get(periods, e.period_id),
      id = text(c, 'id'),
      eventId = text(e, 'id'),
      actor = text(c, 'created_by'),
      amount = cents(c.cents),
      slices = json(c.selected_slices),
      evidence = json(c.evidence),
      reason = text(c, 'reason');
    require(
      customerUuid(actor) &&
        customerUuid(c.owner_actor_id) &&
        amount > 0n &&
        c.confirmed === 'true' &&
        op.actor_id === actor &&
        op.created_by === actor &&
        op.command_type ===
          (conversion ? 'finance.owner.funding_correct' : 'finance.owner.funding_restore') &&
        op.state === 'committed' &&
        op.schema_version === '1' &&
        op.result_schema_version === (conversion ? '1' : '2') &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        customerUuid(op.recovery_epoch),
    );
    require(
      customerDate(c.actual_on) &&
        customerInstant(c.created_at) &&
        customerInstant(op.created_at) &&
        customerInstant(op.committed_at) &&
        customerInstant(e.posted_at) &&
        op.created_at <= c.created_at &&
        c.created_at <= e.posted_at &&
        e.posted_at <= op.committed_at &&
        e.template === 'P21' &&
        e.template_version === '3' &&
        e.event_sequence === '1' &&
        e.effective_on === c.actual_on &&
        e.zero_effect_reason === null,
    );
    require(
      g.operation_id === op.operation_id &&
        g.created_by === actor &&
        g.recovery_epoch === op.recovery_epoch &&
        customerVersion(g.commit_sequence) &&
        g.commit_sequence !== '0' &&
        select(events.values(), 'group_id', text(g, 'id')).length === 1,
    );
    require(
      period.time_zone === e.time_zone &&
        text(period, 'starts_on') <= c.actual_on &&
        c.actual_on <= text(period, 'through_on') &&
        customerVersion(e.period_generation, true) &&
        BigInt(e.period_generation) % 2n === 0n &&
        e.reopened_generation === (e.period_generation === '0' ? null : e.period_generation) &&
        (e.period_generation === '0' ||
          rows('accounting_period_locks').some(
            (lock) =>
              lock.period_id === e.period_id &&
              lock.generation === e.period_generation &&
              lock.state === 'reopened',
          )),
    );
    for (const key of Object.keys(e))
      if (
        key.endsWith('_id') &&
        !['id', 'business_id', 'group_id', 'period_id', 'owner_funding_correction_id'].includes(key)
      )
        require(e[key] === null);
    for (const [key, code, type] of [
      ['contribution_account_id', '3100', 'equity'],
      ['payable_account_id', '2350', 'liability'],
    ] as const) {
      const a = get(accounts, c[key]);
      require(
        a.code === code && a.account_type === type && a.normal_side === 'credit' && a.currency === 'USD',
      );
    }
    const expected = new Map<string, bigint>(),
      add = (
        account: string,
        mapping: string | null,
        purpose: string,
        side: 'debit' | 'credit',
        value: bigint,
        openingId: string | null = null,
      ) => {
        require(value > 0n);
        const key = JSON.stringify([account, mapping, purpose, side, openingId]);
        expected.set(key, (expected.get(key) ?? 0n) + value);
      };
    const selectedMovements = select(movements.values(), 'source_correction_id', id),
      selectedConsumptions = select(consumptions.values(), 'source_correction_id', id);
    let receipt: Record<string, unknown>;
    if (conversion) {
      const parsed = parseOwnerFundingCorrectionResult(
        { state: 'committed', receipt: json(op.result) },
        capture.businessId,
        {
          operationId: text(op, 'operation_id'),
          recoveryEpoch: text(op, 'recovery_epoch'),
          correctionId: id,
          obligationId: text(c, 'result_obligation_id'),
        },
      );
      require(parsed.state === 'committed');
      let offset = 0n;
      require(
        c.result_contribution_id === null &&
          c.contribution_mapping_id === null &&
          c.new_contribution_cents === '0' &&
          selectedConsumptions.length === 0 &&
          selectedMovements.length === parsed.receipt.selectedSlices.length,
      );
      for (const slice of parsed.receipt.selectedSlices) {
        const origin = get(contributions, slice.contributionLotId);
        precedes(origin, e);
        require(
          BigInt(slice.offsetCents) + BigInt(slice.cents) <= cents(origin.cents) &&
            origin.owner_actor_id === c.owner_actor_id &&
            origin.account_id === c.contribution_account_id,
        );
        add(
          text(c, 'contribution_account_id'),
          sourceMapping(origin, 'contribution'),
          'owner_correction_capital',
          'debit',
          BigInt(slice.cents),
        );
        const m = only(
          selectedMovements.filter(
            (m) =>
              m.contribution_lot_id === slice.contributionLotId &&
              m.offset_cents === slice.offsetCents &&
              m.cents === slice.cents,
          ),
        );
        require(
          m.kind === 'conversion' &&
            m.obligation_offset_cents === offset.toString() &&
            m.source_consumption_id === null &&
            m.restoration_of_id === null &&
            m.source_correction_consumption_id === null,
        );
        offset += BigInt(slice.cents);
      }
      const origin = get(obligations, c.result_obligation_id);
      sourceMapping(origin, 'obligation');
      require(origin.cents === c.cents);
      add(
        text(c, 'payable_account_id'),
        text(c, 'payable_mapping_id'),
        'owner_correction_payable',
        'credit',
        amount,
      );
      receipt = {
        schemaVersion: 1,
        kind: c.kind,
        businessId: capture.businessId,
        operationId: op.operation_id,
        correctionId: id,
        ownerId: c.owner_actor_id,
        eventId,
        actualOn: c.actual_on,
        cents: c.cents,
        contributionAccountId: c.contribution_account_id,
        payableMappingId: c.payable_mapping_id,
        payableAccountId: c.payable_account_id,
        obligationId: c.result_obligation_id,
        selectedSlices: slices,
        evidence,
        reason,
        confirmed: true,
      };
      forward++;
    } else {
      const parsed = parseOwnerFundingRestorationResult(
        { state: 'committed', receipt: json(op.result) },
        capture.businessId,
        {
          operationId: text(op, 'operation_id'),
          recoveryEpoch: text(op, 'recovery_epoch'),
          correctionId: id,
          contributionId: c.result_contribution_id ?? null,
        },
      );
      require(parsed.state === 'committed');
      let direct = 0n,
        segments = 0;
      require(
        c.result_obligation_id === null &&
          c.payable_mapping_id === null &&
          selectedConsumptions.length === parsed.receipt.selectedSlices.length,
      );
      for (const slice of parsed.receipt.selectedSlices) {
        const origin = get(obligations, slice.obligationId),
          x = only(
            selectedConsumptions.filter(
              (x) =>
                x.obligation_id === slice.obligationId &&
                x.offset_cents === slice.offsetCents &&
                x.cents === slice.cents,
            ),
          );
        precedes(origin, e);
        require(
          BigInt(slice.offsetCents) + BigInt(slice.cents) <= cents(origin.cents) &&
            origin.owner_actor_id === c.owner_actor_id &&
            origin.account_id === c.payable_account_id,
        );
        const openingOrigin = opening && origin.source_opening_component_id !== null;
        if (openingOrigin)
          add(
            text(c, 'payable_account_id'),
            null,
            'owner_correction_payable_opening',
            'debit',
            BigInt(slice.cents),
            text(origin, 'id'),
          );
        else
          add(
            text(c, 'payable_account_id'),
            sourceMapping(origin, 'obligation'),
            'owner_correction_payable',
            'debit',
            BigInt(slice.cents),
          );
        if (origin.source_funding_split_id !== null || openingOrigin) {
          direct += BigInt(slice.cents);
          continue;
        }
        let covered = 0n;
        for (const prior of select(
          movements.values(),
          'source_correction_id',
          text(origin, 'source_correction_id'),
        ).filter((m) => m.kind === 'conversion')) {
          const from =
              BigInt(slice.offsetCents) > cents(prior.obligation_offset_cents)
                ? BigInt(slice.offsetCents)
                : cents(prior.obligation_offset_cents),
            to =
              BigInt(slice.offsetCents) + BigInt(slice.cents) <
              cents(prior.obligation_offset_cents) + cents(prior.cents)
                ? BigInt(slice.offsetCents) + BigInt(slice.cents)
                : cents(prior.obligation_offset_cents) + cents(prior.cents);
          if (from >= to) continue;
          const offset = cents(prior.offset_cents) + (from - cents(prior.obligation_offset_cents)),
            count = to - from,
            m = only(
              selectedMovements.filter(
                (m) =>
                  m.restoration_of_id === prior.id &&
                  m.source_correction_consumption_id === x.id &&
                  m.offset_cents === offset.toString() &&
                  m.cents === count.toString(),
              ),
            );
          require(
            m.kind === 'conversion_restore' &&
              m.source_consumption_id === null &&
              m.contribution_lot_id === prior.contribution_lot_id &&
              m.obligation_offset_cents === from.toString(),
          );
          const capital = get(contributions, prior.contribution_lot_id);
          require(
            capital.owner_actor_id === c.owner_actor_id && capital.account_id === c.contribution_account_id,
          );
          add(
            text(c, 'contribution_account_id'),
            sourceMapping(capital, 'contribution'),
            'owner_correction_capital',
            'credit',
            count,
          );
          covered += count;
          segments++;
        }
        require(covered === BigInt(slice.cents));
      }
      require(selectedMovements.length === segments && cents(c.new_contribution_cents) === direct);
      if (direct) {
        const origin = get(contributions, c.result_contribution_id);
        sourceMapping(origin, 'contribution');
        add(
          text(c, 'contribution_account_id'),
          text(c, 'contribution_mapping_id'),
          'owner_correction_capital',
          'credit',
          direct,
        );
      } else require(c.result_contribution_id === null && c.contribution_mapping_id === null);
      const restoredSlices = [...selectedMovements]
        .sort(
          (a, b) =>
            compare(text(a, 'restoration_of_id'), text(b, 'restoration_of_id')) ||
            (cents(a.offset_cents) < cents(b.offset_cents)
              ? -1
              : cents(a.offset_cents) > cents(b.offset_cents)
                ? 1
                : compare(text(a, 'id'), text(b, 'id'))),
        )
        .map((m) => ({
          movementId: m.id,
          originalMovementId: m.restoration_of_id,
          contributionLotId: m.contribution_lot_id,
          offsetCents: m.offset_cents,
          cents: m.cents,
          obligationId: get(consumptions, m.source_correction_consumption_id).obligation_id,
          obligationOffsetCents: m.obligation_offset_cents,
        }));
      receipt = {
        schemaVersion: 2,
        kind: c.kind,
        businessId: capture.businessId,
        operationId: op.operation_id,
        correctionId: id,
        ownerId: c.owner_actor_id,
        eventId,
        actualOn: c.actual_on,
        cents: c.cents,
        contributionAccountId: c.contribution_account_id,
        payableAccountId: c.payable_account_id,
        contributionId: c.result_contribution_id,
        contributionMappingId: c.contribution_mapping_id,
        newContributionCents: c.new_contribution_cents,
        selectedSlices: slices,
        evidence,
        reason,
        confirmed: true,
        restoredSlices,
      };
      inverse++;
    }
    require(
      !rows('money_movements').some((m) => m.event_id === eventId) &&
        !rows('owner_custody_movements').some((m) => m.event_id === eventId),
    );
    for (const m of selectedMovements)
      require(
        m.event_id === eventId &&
          m.owner_actor_id === c.owner_actor_id &&
          m.account_id === c.contribution_account_id,
      );
    const entry = only(select(entries.values(), 'event_id', eventId));
    require(entry.entry_sequence === '1');
    const actual = select(lines, 'entry_id', text(entry, 'id'));
    require(actual.length === expected.size);
    for (const line of actual) {
      const debit = cents(line.debit_cents),
        credit = cents(line.credit_cents);
      require(debit > 0n !== credit > 0n);
      const openingId = opening ? (line.owner_opening_obligation_id ?? null) : null;
      if (openingId !== null) {
        const origin = get(obligations, openingId);
        require(
          opening &&
            origin.source_opening_component_id !== null &&
            line.fixed_mapping_id === null &&
            line.purpose === 'owner_correction_payable_opening' &&
            line.account_id === origin.account_id &&
            debit > 0n,
        );
      } else {
        const mapping = get(mappings, line.fixed_mapping_id);
        require(
          customerDate(mapping.effective_from) &&
            mapping.effective_from <= c.actual_on &&
            customerInstant(mapping.created_at) &&
            mapping.created_at <= e.posted_at &&
            mapping.account_id === line.account_id &&
            mapping.purpose ===
              (line.purpose === 'owner_correction_capital' ? 'owner_contribution' : 'due_owner'),
        );
      }
      const key = JSON.stringify([
        line.account_id,
        line.fixed_mapping_id,
        line.purpose,
        debit > 0n ? 'debit' : 'credit',
        openingId,
      ]);
      require(expected.get(key) === (debit || credit));
      expected.delete(key);
      for (const field of Object.keys(line))
        if (
          field.endsWith('_id') &&
          ![
            'id',
            'business_id',
            'entry_id',
            'account_id',
            openingId === null ? 'fixed_mapping_id' : 'owner_opening_obligation_id',
          ].includes(field)
        )
          require(line[field] === null);
    }
    require(expected.size === 0);
    require(isDeepStrictEqual(json(op.result), receipt));
    const payload = [
      op.command_type,
      1,
      capture.businessId,
      actor,
      op.recovery_epoch,
      id,
      conversion ? c.result_obligation_id : c.result_contribution_id,
      conversion ? c.payable_mapping_id : c.contribution_mapping_id,
      c.actual_on,
      slices,
      evidence,
      reason,
      true,
    ];
    require(op.payload_hash === digest(payload));
    const audit = auditFor(op, 'owner_funding_corrections', id, 'record', reason, receipt);
    require(text(audit, 'recorded_at') >= text(e, 'posted_at'));
    seen.add(text(op, 'operation_id'));
  }
  for (const op of operations.values())
    if (
      [
        'finance.owner.funding_correct',
        'finance.owner.funding_restore',
        'finance.owner.funding_correct.retire',
        'finance.owner.funding_restore.retire',
      ].includes(text(op, 'command_type'))
    ) {
      if (!text(op, 'command_type').endsWith('.retire')) {
        require(seen.has(text(op, 'operation_id')));
        continue;
      }
      require(
        op.state === 'committed' &&
          op.schema_version === '1' &&
          op.result_schema_version === '1' &&
          op.actor_id === op.created_by &&
          op.origin === 'manual' &&
          op.import_row_id === null &&
          customerUuid(op.actor_id) &&
          customerUuid(op.recovery_epoch) &&
          customerInstant(op.committed_at),
      );
      const raw = json(op.result);
      require(raw !== null && typeof raw === 'object' && !Array.isArray(raw));
      const r = raw as Record<string, unknown>,
        conversion = op.command_type === 'finance.owner.funding_correct.retire';
      require(customerUuid(r.originalEpoch) && customerUuid(r.correctionId));
      const reference = {
        operationId: text(op, 'operation_id'),
        recoveryEpoch: r.originalEpoch,
        correctionId: r.correctionId,
      };
      const parsed = conversion
        ? parseOwnerFundingCorrectionResult({ state: 'retired', receipt: r }, capture.businessId, {
            ...reference,
            obligationId: r.obligationId as string,
          })
        : parseOwnerFundingRestorationResult({ state: 'retired', receipt: r }, capture.businessId, {
            ...reference,
            contributionId: r.contributionId as string | null,
          });
      require(
        parsed.state === 'retired' &&
          parsed.receipt.reviewEpoch === op.recovery_epoch &&
          op.payload_hash === digest({ ...parsed.receipt, actorId: op.actor_id }) &&
          !select(groups.values(), 'operation_id', text(op, 'operation_id')).length &&
          !select(corrections.values(), 'operation_id', text(op, 'operation_id')).length,
      );
      auditFor(op, 'operations', text(op, 'id'), 'retire', parsed.receipt.reason, parsed.receipt);
      retired++;
    }
  for (const e of events.values())
    if (e.owner_funding_correction_id !== null)
      require(corrections.has(text(e, 'owner_funding_correction_id')));
  for (const m of movements.values())
    if (m.source_correction_id !== null) require(corrections.has(text(m, 'source_correction_id')));
  for (const x of consumptions.values()) require(corrections.has(text(x, 'source_correction_id')));
  return Object.freeze({
    profile: 'crest.supplied-owner-funding-posting-sources.v1' as const,
    forwardCorrections: forward,
    inverseCorrections: inverse,
    retiredOriginals: retired,
    recordedMappingsAndJournalVerified: true as const,
    originalReceiptsAndPayloadHashesVerified: true as const,
    retainedAuditPayloadsVerified: true as const,
    correctionPostingSourcesVerified: true as const,
    sourceAuthorizationVerified: false as const,
    fullBusinessReconciliationVerified: false as const,
    assurance: 'internal_consistency_only' as const,
    completeBackup: false as const,
  });
}

// Explicit expanded-cohort entry; the original208-source entry remains closed.
export function verifyOwnerFundingSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return verifySources(capture, false);
}
export function verifyOwnerReturnFundingSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return verifySources(capture, true);
}

export function verifyOwnerOpeningFundingSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
) {
  return verifySources(capture, true, true);
}
export function verifyOwnerActualReturnFundingSourceIntegrity(
  capture: Pick<CurrentBusinessRows, 'profile' | 'businessId' | 'sources'>,
  options: Readonly<{ allowMixedFees?: boolean }> = {},
) {
  return verifySources(capture, true, true, true, options);
}
