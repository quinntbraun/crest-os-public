import { includesOwnerRecords } from './book-source-columns.ts';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerInstant, customerUuid, customerVersion } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { verifyUnclassifiedResolutionChain } from '../tooling/recovery-unclassified-resolution-history.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import {
  parseUnclassifiedDistributionRequest,
  type UnclassifiedDistributionRequest,
} from './unclassified-distribution-contract.ts';
import {
  parseUnclassifiedExpenseRequest,
  type UnclassifiedExpenseRequest,
} from './unclassified-expense-contract.ts';
import {
  parseUnclassifiedCapitalRequest,
  type UnclassifiedCapitalRequest,
} from './unclassified-capital-contract.ts';
import {
  parseUnclassifiedBankReturnRequest,
  type UnclassifiedBankReturnRequest,
} from './unclassified-bank-return-contract.ts';
import {
  parseUnclassifiedPayableRequest,
  type UnclassifiedPayableRequest,
} from './unclassified-payable-contract.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';
import { verifyUnclassifiedCostCorrectionCapacity } from './unclassified-cost-correction-capacity.ts';

type Row = CurrentBusinessRows['sources'][number]['rows'][number];
type Body =
  | UnclassifiedDistributionRequest
  | UnclassifiedExpenseRequest
  | UnclassifiedCapitalRequest
  | UnclassifiedBankReturnRequest
  | UnclassifiedPayableRequest;
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_CLASSIFICATION_SOURCE_INTEGRITY_REQUIRED');
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
const json = (value: string | null | undefined) => {
  require(typeof value === 'string');
  return parseRecoveryJson(value);
};
const sha = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
const positive = (value: unknown) => {
  require(
    typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n,
  );
  return BigInt(value);
};

// Detailed immutable P34 source interpretation, separate from original money
// and capital recognition. Every cause has a closed request and posting family.
export function verifyUnclassifiedClassificationSourceIntegrity(capture: CurrentBusinessRows) {
  require(
    (includesOwnerRecords(capture.profile) ||
      capture.profile === 'crest.unclassified-business-candidate.v1') &&
      customerUuid(capture.businessId),
  );
  const sources = new Map(capture.sources.map((source) => [source.source, source]));
  require(sources.size === capture.sources.length);
  const rows = (name: string) => {
    const source = sources.get(name);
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
  function get(map: Map<string, Row>, id: unknown) {
    require(typeof id === 'string');
    const value = map.get(id);
    require(value);
    return value;
  }
  const resolutions = index('crest.unclassified_outflow_resolutions'),
    items = index('crest.unclassified_money_items'),
    events = index('crest.financial_events'),
    groups = index('crest.atomic_finance_groups'),
    operations = index('crest_private.operations', 'operation_id'),
    mappings = index('crest.account_mapping_versions'),
    accounts = index('crest.accounts'),
    channels = index('crest.money_channel_versions'),
    periods = index('crest.accounting_periods'),
    movements = index('crest.money_movements'),
    external = index('crest.external_money_evidence'),
    payables = index('crest.supplier_payables');
  const details = new Map(
    [
      'unclassified_owner_distribution_resolutions',
      'unclassified_expense_resolutions',
      'unclassified_capital_resolutions',
      'unclassified_bank_returns',
      'unclassified_payable_resolutions',
    ].map((name) => [name, index('crest.' + name)]),
  );
  const costs = new Map<
      string,
      { detail: Row; body: UnclassifiedExpenseRequest | UnclassifiedCapitalRequest }
    >(),
    seenDetails = new Set<string>(),
    seenEvents = new Set<string>();
  let actualBankMovements = 0;
  const typed = new Map(
    includesOwnerRecords(capture.profile)
      ? rows('crest.clearing_decisions')
          .filter((d) => d.kind === 'outflow')
          .map((d) => [text(d, 'id'), d])
      : [],
  );
  for (const r of resolutions.values()) {
    const decision = typed.get(text(r, 'id'));
    if (decision) {
      require(
        (r.cause === 'debt_principal' || r.cause === 'tax_payable_settlement') &&
          decision.cause === r.cause &&
          decision.event_id === r.event_id &&
          decision.item_id === r.item_id,
      );
      continue;
    }
    if (r.cause === 'transfer_dispatch') continue;
    const item = get(items, r.item_id),
      e = get(events, r.event_id),
      g = get(groups, e.group_id),
      op = get(operations, r.operation_id),
      period = get(periods, e.period_id),
      clearing = get(mappings, item.clearing_mapping_id),
      amount = positive(r.cents);
    let body: Body,
      d: Row,
      family: string,
      prefix: string,
      journalPrefix: string,
      target: Row,
      targetAccount: Row,
      bank: UnclassifiedBankReturnRequest | undefined;
    if (r.cause === 'owner_distribution') {
      d = get(details.get('unclassified_owner_distribution_resolutions')!, r.id);
      body = parseUnclassifiedDistributionRequest(json(d.request), capture.businessId);
      target = get(mappings, d.owner_mapping_id);
      require(body.ownerMappingId === target.id && target.purpose === 'owner_draw');
      targetAccount = get(accounts, target.account_id);
      require(
        targetAccount.code === '3200' &&
          targetAccount.account_type === 'equity' &&
          targetAccount.normal_side === 'debit' &&
          targetAccount.control_kind === null &&
          targetAccount.report_role === 'contra_equity',
      );
      family = 'distribution';
      prefix = 'crest.unclassified-owner-distribution.v1';
      journalPrefix = 'unclassified_distribution';
    } else if (r.cause === 'ordinary_expense') {
      d = get(details.get('unclassified_expense_resolutions')!, r.id);
      const parsed = parseUnclassifiedExpenseRequest(json(d.request), capture.businessId);
      body = parsed;
      target = get(mappings, d.category_mapping_id);
      targetAccount = get(accounts, target.account_id);
      require(
        parsed.categoryMappingId === target.id &&
          target.purpose === parsed.categoryPurpose &&
          targetAccount.account_type === 'expense' &&
          targetAccount.normal_side === 'debit' &&
          targetAccount.control_kind === null &&
          targetAccount.report_role === 'expense',
      );
      costs.set(text(r, 'id'), { detail: d, body: parsed });
      family = 'expense';
      prefix = 'crest.unclassified-expense.v1';
      journalPrefix = 'unclassified_expense';
    } else if (r.cause === 'fixed_asset' || r.cause === 'prepaid') {
      d = get(details.get('unclassified_capital_resolutions')!, r.id);
      const parsed = parseUnclassifiedCapitalRequest(json(d.request), capture.businessId);
      body = parsed;
      target = get(mappings, d.mapping_id);
      targetAccount = get(accounts, target.account_id);
      require(
        parsed.cause === r.cause &&
          parsed.mappingId === target.id &&
          target.purpose === r.cause &&
          targetAccount.code === (r.cause === 'fixed_asset' ? '1500' : '1150') &&
          targetAccount.account_type === 'asset' &&
          targetAccount.normal_side === 'debit' &&
          targetAccount.control_kind === r.cause &&
          targetAccount.report_role === r.cause &&
          d.capital_schedule_id === parsed.schedule.id &&
          isDeepStrictEqual(json(d.schedule), parsed.schedule),
      );
      costs.set(text(r, 'id'), { detail: d, body: parsed });
      family = 'capital';
      prefix = 'crest.unclassified-capital.v1';
      journalPrefix = 'unclassified_capital';
    } else if (r.cause === 'payable_settlement') {
      d = get(details.get('unclassified_payable_resolutions')!, r.id);
      const parsed = parseUnclassifiedPayableRequest(json(d.request), capture.businessId),
        payable = get(payables, d.payable_id);
      body = parsed;
      target = get(mappings, payable.payable_mapping_id);
      targetAccount = get(accounts, target.account_id);
      require(
        parsed.payableId === payable.id &&
          d.event_id === e.id &&
          payable.payable_account_id === targetAccount.id &&
          target.purpose === 'payable' &&
          targetAccount.code === '2200' &&
          targetAccount.account_type === 'liability' &&
          targetAccount.normal_side === 'credit' &&
          targetAccount.control_kind === 'payable' &&
          targetAccount.report_role === 'payable',
      );
      family = 'payable';
      prefix = 'crest.unclassified-payable.v1';
      journalPrefix = 'payable_resolution';
    } else {
      require(r.cause === 'bank_error_return');
      d = get(details.get('unclassified_bank_returns')!, r.id);
      bank = parseUnclassifiedBankReturnRequest(json(d.request), capture.businessId);
      body = bank;
      target = get(channels, d.channel_version_id);
      targetAccount = get(accounts, target.account_id);
      require(
        bank.channelId === target.channel_id &&
          bank.channelVersion === target.version &&
          target.active === 'true' &&
          target.ownership_scope === 'dedicated_business' &&
          ['bank', 'wallet'].includes(text(target, 'kind')) &&
          targetAccount.account_type === 'asset' &&
          targetAccount.normal_side === 'debit' &&
          targetAccount.report_role === 'money' &&
          targetAccount.control_kind === target.kind,
      );
      family = 'bank_return';
      prefix = 'crest.unclassified-bank-return.v1';
      journalPrefix = 'bank_error_return';
    }
    require(
      targetAccount.currency === 'USD' &&
        clearing.account_id !== targetAccount.id &&
        text(target, 'effective_from') <= body.effectiveOn,
    );
    require(
      item.kind === 'outflow' &&
        body.itemId === item.id &&
        body.action === r.action &&
        body.cents === r.cents &&
        body.reference.operationId === r.operation_id &&
        body.reference.recoveryEpoch === op.recovery_epoch &&
        body.reference.resolutionId === r.id &&
        body.reversesId === r.reverses_id &&
        body.originalSourceSha256 === r.original_source_sha256,
    );
    const economic = 'cost' in body ? body.cost.incurredOn : text(item, 'actual_on');
    require(
      r.economic_on === economic &&
        e.effective_on === body.effectiveOn &&
        e.effective_on! >= item.actual_on! &&
        e.effective_on! >= period.starts_on! &&
        e.effective_on! <= period.through_on! &&
        e.time_zone === period.time_zone &&
        e.period_generation === body.expectedGeneration &&
        e.template === 'P34' &&
        e.template_version === '1' &&
        e.event_sequence === '1' &&
        r.component_sequence === '1' &&
        e.zero_effect_reason === null,
    );
    require(
      customerVersion(e.period_generation, true) &&
        BigInt(e.period_generation) % 2n === 0n &&
        e.reopened_generation === (e.period_generation === '0' ? null : e.period_generation),
    );
    if (e.period_generation !== '0')
      require(
        rows('crest.accounting_period_locks').some(
          (lock) =>
            lock.period_id === e.period_id &&
            lock.generation === e.period_generation &&
            lock.state === 'reopened',
        ),
      );
    for (const key of Object.keys(e))
      if (key.endsWith('_id') && !['id', 'business_id', 'group_id', 'period_id'].includes(key))
        require(e[key] === null);
    require(
      g.operation_id === r.operation_id &&
        g.created_by === r.created_by &&
        g.recovery_epoch === op.recovery_epoch &&
        customerVersion(g.commit_sequence) &&
        rows('crest.financial_events').filter((event) => event.group_id === g.id).length === 1,
    );
    require(
      op.command_type === 'finance.unclassified_outflow.' + family &&
        op.state === 'committed' &&
        op.schema_version === '1' &&
        op.result_schema_version === '1' &&
        op.actor_id === r.created_by &&
        op.created_by === r.created_by &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        customerInstant(op.created_at) &&
        customerInstant(op.committed_at) &&
        customerInstant(r.created_at) &&
        customerInstant(e.posted_at) &&
        op.created_at <= r.created_at &&
        r.created_at <= e.posted_at &&
        e.posted_at <= op.committed_at,
    );
    require(
      op.payload_hash ===
        sha([
          'finance.unclassified_outflow.' + family,
          1,
          capture.businessId,
          r.created_by,
          op.recovery_epoch,
          body,
        ]) &&
        r.source_sha256 ===
          sha([
            prefix,
            capture.businessId,
            r.created_by,
            op.recovery_epoch,
            e.id,
            e.period_id,
            e.period_generation,
            e.time_zone,
            economic,
            clearing.id,
            target.id,
            body,
          ]),
    );
    require(
      r.previous_revision === (body.expectedRevision === '0' ? null : body.expectedRevision) &&
        BigInt(text(r, 'revision')) === BigInt(body.expectedRevision) + 1n &&
        r.previous_history_sha256 === body.historySha256,
    );
    const receipt = {
      schemaVersion: 1,
      businessId: capture.businessId,
      resolutionId: r.id,
      itemId: item.id,
      operationId: r.operation_id,
      eventId: e.id,
      body,
      sourceSha256: r.source_sha256,
      revision: r.revision,
      historySha256: r.history_sha256,
      unresolvedCents: r.unresolved_after,
      moneyMovementRecorded: bank !== undefined,
      ...(bank ? { moneyMovementId: r.money_movement_id, externalEvidenceId: r.external_evidence_id } : {}),
    };
    require(isDeepStrictEqual(json(op.result), receipt));
    verifyRetainedFinancialSourceAudit(
      rows('crest_private.audit_events'),
      op,
      'unclassified_outflow_resolutions',
      text(r, 'id'),
      text(r, 'action'),
      body.reason,
      receipt,
    );
    let movementId: string | null = null;
    if (bank) {
      const movement = get(movements, r.money_movement_id),
        identity = get(external, r.external_evidence_id);
      movementId = text(movement, 'id');
      require(
        movement.id === bank.reference.moneyMovementId &&
          movement.event_id === e.id &&
          movement.account_id === targetAccount.id &&
          movement.evidence_id === identity.id &&
          movement.signed_cents === (r.action === 'classify' ? r.cents : '-' + r.cents),
      );
      for (const key of Object.keys(movement))
        if (
          key.endsWith('_id') &&
          !['id', 'business_id', 'event_id', 'account_id', 'evidence_id'].includes(key)
        )
          require(movement[key] === null);
      require(
        identity.id === bank.externalEvidence.envelopeId &&
          identity.provider_namespace === target.provider_namespace &&
          identity.external_account_id === targetAccount.id &&
          identity.id_namespace === bank.externalEvidence.identity.namespace &&
          identity.external_id === bank.externalEvidence.identity.id &&
          identity.raw_reference === bank.externalEvidence.rawReference &&
          identity.normalization_rule === 'exact_case_v1' &&
          identity.confirmed_on === e.effective_on &&
          identity.signed_cents === bank.externalEvidence.signedCents &&
          identity.currency === 'USD' &&
          identity.zero_net_receipt_payment_id === null,
      );
      require(rows('crest.money_movements').filter((row) => row.event_id === e.id).length === 1);
      actualBankMovements++;
    } else
      require(
        r.money_movement_id === null &&
          r.external_evidence_id === null &&
          rows('crest.money_movements').every((row) => row.event_id !== e.id),
      );
    const journals = rows('crest.journal_entries').filter((entry) => entry.event_id === e.id);
    require(journals.length === 1 && journals[0]!.entry_sequence === '1');
    const lines = rows('crest.journal_lines').filter((line) => line.entry_id === journals[0]!.id);
    require(lines.length === 2);
    for (const [targetLine, accountId, mappingId, purpose, moneyMovementId] of [
      [
        true,
        targetAccount.id,
        bank ? null : target.id,
        journalPrefix + (bank ? '_money' : '_target'),
        movementId,
      ],
      [false, clearing.account_id, clearing.id, journalPrefix + '_clearing', null],
    ] as const) {
      const debit = targetLine === (r.action === 'classify'),
        found = lines.filter(
          (line) =>
            line.account_id === accountId &&
            line.fixed_mapping_id === mappingId &&
            line.purpose === purpose &&
            line.money_movement_id === moneyMovementId &&
            line.debit_cents === (debit ? amount.toString() : '0') &&
            line.credit_cents === (debit ? '0' : amount.toString()),
        );
      require(found.length === 1);
      for (const key of Object.keys(found[0]!))
        if (
          key.endsWith('_id') &&
          !['id', 'business_id', 'entry_id', 'account_id', 'fixed_mapping_id', 'money_movement_id'].includes(
            key,
          )
        )
          require(found[0]![key] === null);
    }
    if ('cost' in body)
      require(
        d.incurred_on === body.cost.incurredOn &&
          d.description === body.cost.description &&
          d.vendor === body.cost.vendor &&
          d.unknown_vendor_reason === body.cost.unknownVendorReason &&
          d.purchase_tax_cents === body.cost.purchaseTaxCents &&
          d.purchase_tax_treatment === body.cost.purchaseTaxTreatment,
      );
    if (r.action === 'reverse') {
      const parent = get(resolutions, r.reverses_id);
      require(
        parent.action === 'classify' &&
          parent.cause === r.cause &&
          parent.item_id === r.item_id &&
          parent.source_sha256 === r.original_source_sha256 &&
          e.effective_on! >= get(events, parent.event_id).effective_on!,
      );
      if (!bank) {
        const parentDetail = [...details.values()].map((map) => map.get(text(parent, 'id'))).find(Boolean);
        require(parentDetail);
        const key =
          r.cause === 'owner_distribution'
            ? 'owner_mapping_id'
            : r.cause === 'ordinary_expense'
              ? 'category_mapping_id'
              : r.cause === 'payable_settlement'
                ? 'payable_id'
                : 'mapping_id';
        require(d[key] === parentDetail[key]);
      }
    } else if (!bank && r.cause !== 'payable_settlement') {
      require(
        ![...mappings.values()].some(
          (version) =>
            version.purpose === target.purpose &&
            version.created_at! <= g.created_at! &&
            version.effective_from! <= body.effectiveOn &&
            version.effective_from! > target.effective_from!,
        ),
      );
    }
    if (bank)
      require(
        ![...channels.values()].some(
          (version) =>
            version.channel_id === target.channel_id &&
            version.created_at! <= g.created_at! &&
            version.effective_from! <= body.effectiveOn &&
            version.effective_from! > target.effective_from!,
        ),
      );
    const available = rows('crest.account_versions')
      .filter((version) => version.account_id === targetAccount.id && version.created_at! <= g.created_at!)
      .sort((a, b) => (BigInt(text(a, 'version')) > BigInt(text(b, 'version')) ? -1 : 1));
    require(available[0]?.active === 'true');
    require(!seenDetails.has(text(d, 'id')) && !seenEvents.has(text(e, 'id')));
    seenDetails.add(text(d, 'id'));
    seenEvents.add(text(e, 'id'));
  }
  for (const map of details.values())
    for (const detail of map.values()) require(seenDetails.has(text(detail, 'id')));
  for (const [id, entry] of costs) {
    const r = get(resolutions, id);
    if (r.action !== 'classify') continue;
    const reversals = [...resolutions.values()].filter((row) => row.reverses_id === id),
      tax = BigInt(entry.body.cost.purchaseTaxCents);
    let reversedTax = 0n,
      reversedNet = 0n;
    for (const reverse of reversals) {
      const child = costs.get(text(reverse, 'id'));
      require(child);
      const a = entry.body.cost,
        b = child.body.cost;
      require(
        a.incurredOn === b.incurredOn &&
          a.description === b.description &&
          a.vendor === b.vendor &&
          a.unknownVendorReason === b.unknownVendorReason,
      );
      reversedTax += BigInt(b.purchaseTaxCents);
      reversedNet += BigInt(text(reverse, 'cents')) - BigInt(b.purchaseTaxCents);
      if ('schedule' in entry.body) {
        require('schedule' in child.body && isDeepStrictEqual(entry.body.schedule, child.body.schedule));
      } else
        require('categoryPurpose' in child.body && entry.body.categoryPurpose === child.body.categoryPurpose);
    }
    const capacity = verifyUnclassifiedCostCorrectionCapacity(
      { cents: text(r, 'cents'), taxCents: tax.toString() },
      reversals.map((reverse) => ({
        cents: text(reverse, 'cents'),
        taxCents: costs.get(text(reverse, 'id'))!.body.cost.purchaseTaxCents,
      })),
    );
    require(
      capacity.reversedTaxCents === reversedTax.toString() &&
        capacity.reversedNetCents === reversedNet.toString(),
    );
    if ('schedule' in entry.body) {
      const schedule = entry.body.schedule,
        remaining = BigInt(text(r, 'cents')) - reversedTax - reversedNet;
      if (schedule.kind === 'fixed_asset' && remaining > 0n && schedule.residualCents !== null)
        require(remaining >= BigInt(schedule.residualCents));
      for (const other of costs.values())
        if ('schedule' in other.body && other.body.schedule.subjectId === schedule.subjectId)
          require(
            other.body.schedule.kind === schedule.kind &&
              other.body.schedule.label === schedule.label &&
              other.body.schedule.category === schedule.category,
          );
    }
  }
  const business = rows('crest.businesses').find((row) => row.id === capture.businessId);
  require(business);
  const asOfOn = new Intl.DateTimeFormat('en-CA', {
    timeZone: text(business, 'timezone'),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(capture.observedAt));
  for (const item of items.values()) {
    if (item.kind === 'inflow' && includesOwnerRecords(capture.profile)) continue;
    const e = get(events, item.event_id),
      g = get(groups, e.group_id),
      review = json(item.review_context);
    require(review && typeof review === 'object' && !Array.isArray(review) && 'sourceSha256' in review);
    const root = {
      profile: 'crest.unclassified-resolution-root.v1',
      businessId: capture.businessId,
      itemId: item.id,
      originalCents: item.cents,
      actualOn: item.actual_on,
      originalEventId: e.id,
      originalOperationId: item.operation_id,
      originalGroupSequence: g.commit_sequence,
      originalCaptureSha256: review.sourceSha256,
      clearingMappingId: item.clearing_mapping_id,
    };
    const chain = [...resolutions.values()]
      .filter((row) => row.item_id === item.id)
      .map((row) => {
        const event = get(events, row.event_id),
          group = get(groups, event.group_id),
          movement = row.money_movement_id === null ? null : get(movements, row.money_movement_id);
        return {
          entry: {
            id: row.id,
            businessId: capture.businessId,
            itemId: item.id,
            operationId: row.operation_id,
            eventId: event.id,
            groupSequence: group.commit_sequence,
            eventSequence: Number(event.event_sequence),
            componentSequence: Number(row.component_sequence),
            action: row.action,
            cause: row.cause,
            cents: row.cents,
            effectiveOn: event.effective_on,
            economicOn: row.economic_on,
            reversesId: row.reverses_id,
            originalSourceSha256: row.original_source_sha256,
            sourceSha256: row.source_sha256,
            moneyEvidence: movement
              ? {
                  externalEvidenceId: row.external_evidence_id,
                  moneyMovementId: movement.id,
                  signedCents: movement.signed_cents,
                }
              : null,
          },
          revision: text(row, 'revision'),
          previous_revision: row.previous_revision!,
          unresolved_after: text(row, 'unresolved_after'),
          previous_history_sha256: text(row, 'previous_history_sha256'),
          history_sha256: text(row, 'history_sha256'),
        };
      })
      .sort((a, b) =>
        BigInt(a.entry.groupSequence!) < BigInt(b.entry.groupSequence!)
          ? -1
          : BigInt(a.entry.groupSequence!) > BigInt(b.entry.groupSequence!)
            ? 1
            : a.entry.eventSequence - b.entry.eventSequence ||
              a.entry.componentSequence - b.entry.componentSequence,
      );
    verifyUnclassifiedResolutionChain(
      root,
      asOfOn,
      chain,
      includesOwnerRecords(capture.profile) ? 177 : 173,
    );
  }
  return Object.freeze({
    classifications: seenDetails.size + typed.size,
    actualBankMovements,
    datedResolutionChainsVerified: true as const,
    capitalRecognitionVerified: false as const,
    payableCapacityVerified: false as const,
    sourceAuthorityVerified: false as const,
    completeBackup: false as const,
  });
}
