import { includesOwnerRecords } from './book-source-columns.ts';
import { moneyEvidenceContext, indexedIdentityCheck } from './money-evidence-context.ts';
import { economicIdentitiesBefore } from './economic-identities-before.ts';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerInstant, customerUuid, customerVersion } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { prepareUnclassifiedMoney } from './unclassified-money-plan.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';

type Row = CurrentBusinessRows['sources'][number]['rows'][number];
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_OUTFLOW_SOURCE_INTEGRITY_REQUIRED');
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
const sha = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
const json = (value: string | null | undefined) => {
  require(typeof value === 'string');
  return parseRecoveryJson(value);
};
const day = (instant: string, zone: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(instant));

// Independent original-withdrawal interpretation. Reading a balanced journal
// alone cannot establish that exactly the reviewed money actually moved.
export function verifyUnclassifiedOutflowSourceIntegrity(capture: CurrentBusinessRows) {
  const typed = includesOwnerRecords(capture.profile);
  require(
    (typed || capture.profile === 'crest.unclassified-business-candidate.v1') &&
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
  const events = index('crest.financial_events'),
    groups = index('crest.atomic_finance_groups'),
    operations = index('crest_private.operations', 'operation_id'),
    channels = index('crest.money_channel_versions'),
    mappings = index('crest.account_mapping_versions'),
    accounts = index('crest.accounts'),
    evidence = index('crest.external_money_evidence'),
    movements = index('crest.money_movements'),
    periods = index('crest.accounting_periods');
  const identities = economicIdentitiesBefore(rows, events, groups);
  const origins = typed ? index('crest.funding_origins') : new Map<string, Row>();
  const group = (name: string, key: string) => {
    const result = new Map<string, Row[]>();
    for (const row of rows(name)) {
      const id = text(row, key),
        list = result.get(id) ?? [];
      list.push(row);
      result.set(id, list);
    }
    return (id: string) => result.get(id) ?? [];
  };
  const entriesFor = group('crest.journal_entries', 'event_id'),
    linesFor = group('crest.journal_lines', 'entry_id');
  const movementsFor = group('crest.money_movements', 'event_id'),
    eventsFor = group('crest.financial_events', 'group_id');
  const partitionsFor = typed ? group('crest.funding_partitions', 'origin_id') : () => [];
  const allocated = typed ? new Set(rows('crest.allocation_events').map((x) => x.partition_id)) : new Set();
  const depositOrigins = new Set<string>();
  let deposits = 0,
    depositCents = 0n,
    cents = 0n;
  const seenEvents = new Set<string>(),
    seenMovements = new Set<string>(),
    seenEvidence = new Set<string>();
  for (const item of rows('crest.unclassified_money_items')) {
    const incoming = typed && item.kind === 'inflow';
    const purpose = incoming ? 'unidentified_inflow' : 'suspense_outflow';
    const command = incoming ? 'finance.unclassified_inflow.record' : 'finance.unclassified_outflow.record';
    require(
      (incoming || (item.kind === 'outflow' && item.funding_origin_id === null)) &&
        item.currency === 'USD' &&
        customerUuid(item.id) &&
        customerUuid(item.created_by),
    );
    const e = get(events, item.event_id),
      g = get(groups, e.group_id),
      op = get(operations, item.operation_id),
      channel = get(channels, item.channel_version_id),
      mapping = get(mappings, item.clearing_mapping_id),
      account = get(accounts, mapping.account_id),
      period = get(periods, e.period_id),
      external = get(evidence, item.evidence_id),
      movement = get(movements, item.money_movement_id);
    const captured = json(item.review_context);
    require(moneyEvidenceContext(captured, true));
    require(
      customerVersion(g.commit_sequence) &&
        g.operation_id === item.operation_id &&
        g.created_by === item.created_by &&
        g.recovery_epoch === op.recovery_epoch,
    );
    const prior =
      captured.identityCheck === indexedIdentityCheck ? [] : identities(BigInt(text(g, 'commit_sequence')));
    const { externalEvidenceCount, sourceSha256, ...material } = captured;
    require(
      externalEvidenceCount === prior.length &&
        sourceSha256 === sha({ ...material, externalEvidence: prior }),
    );
    const body = json(item.request),
      plan = prepareUnclassifiedMoney(body, { ...material, sourceSha256, externalEvidence: prior }),
      request = plan;
    if (incoming) {
      const root = get(origins, item.funding_origin_id),
        id = text(root, 'id'),
        parts = partitionsFor(id);
      require(
        !depositOrigins.has(id) &&
          plan.fundingOrigin?.originId === id &&
          root.cents === item.cents &&
          root.payment_id === null &&
          root.opening_root_id === null &&
          root.opening_cutover_id === null &&
          root.customer_id === null &&
          root.currency === 'USD' &&
          parts.length === 1,
      );
      const partition = parts[0]!;
      require(
        partition.position === '1' &&
          partition.first_cent === '1' &&
          partition.last_cent === item.cents &&
          !allocated.has(partition.id),
      );
      depositOrigins.add(id);
    }
    require(
      plan.kind === item.kind &&
        plan.businessId === capture.businessId &&
        plan.reference.itemId === item.id &&
        plan.reference.operationId === item.operation_id &&
        plan.reference.recoveryEpoch === op.recovery_epoch &&
        plan.cents === item.cents &&
        plan.actualOn === item.actual_on &&
        plan.reason === item.reason,
    );
    require(
      plan.approval.actorId === item.created_by &&
        item.approved_by === item.created_by &&
        plan.approval.evidence.reference === item.approval_reference &&
        plan.approval.evidence.sha256 === item.approval_sha256 &&
        plan.resolutionTask.taskId === item.resolution_task_id &&
        plan.resolutionTask.assignedActorId === item.resolution_assigned_actor_id &&
        plan.resolutionTask.dueOn === item.resolution_due_on &&
        plan.resolutionTask.reason === item.resolution_reason,
    );
    const channelBody = {
      schemaVersion: 1,
      businessId: capture.businessId,
      channelId: channel.channel_id,
      version: channel.version,
      effectiveFrom: channel.effective_from,
      accountId: channel.account_id,
      ownerActorId: channel.owner_actor_id,
      kind: channel.kind,
      ownershipScope: channel.ownership_scope,
      providerNamespace: channel.provider_namespace,
      maskedSuffix: channel.masked_suffix,
      label: channel.label,
      ownershipEvidence: channel.ownership_evidence,
      openingState: channel.opening_state,
      openingOn: channel.opening_on,
      openingCents: channel.opening_cents,
      openingEvidence: channel.opening_evidence,
      active: channel.active === 'true',
      reason: channel.reason,
      auditEventId: channel.audit_event_id,
    };
    require(
      isDeepStrictEqual(plan.channel.channel, channelBody) &&
        plan.channel.versionId === channel.id &&
        plan.clearingMapping.id === mapping.id &&
        mapping.purpose === purpose &&
        mapping.account_id === plan.clearingMapping.accountId &&
        mapping.version === plan.clearingMapping.version &&
        mapping.effective_from === plan.clearingMapping.effectiveFrom &&
        mapping.reason === plan.clearingMapping.reason &&
        mapping.audit_event_id === plan.clearingMapping.auditEventId,
    );
    require(
      account.code === plan.clearingMapping.accountCode &&
        account.account_type === plan.clearingMapping.accountType &&
        account.normal_side === plan.clearingMapping.normalSide &&
        account.control_kind === plan.clearingMapping.controlKind &&
        account.report_role === plan.clearingMapping.reportRole &&
        account.currency === 'USD',
    );
    const next = (values: Iterable<Row>, key: string, value: string, from: string) =>
      [...values]
        .filter((row) => row[key] === value && row.created_at! <= g.created_at! && row.effective_from! > from)
        .map((row) => text(row, 'effective_from'))
        .sort()[0] ?? null;
    require(
      plan.channel.effectiveUntil ===
        next(channels.values(), 'channel_id', text(channel, 'channel_id'), text(channel, 'effective_from')) &&
        plan.clearingMapping.effectiveUntil ===
          next(mappings.values(), 'purpose', purpose, text(mapping, 'effective_from')),
    );
    require(
      ![...channels.values()].some(
        (row) =>
          row.channel_id === channel.channel_id &&
          row.created_at! <= g.created_at! &&
          row.effective_from! <= plan.actualOn &&
          row.effective_from! > channel.effective_from!,
      ),
    );
    require(
      ![...mappings.values()].some(
        (row) =>
          row.purpose === purpose &&
          row.created_at! <= g.created_at! &&
          row.effective_from! <= plan.actualOn &&
          row.effective_from! > mapping.effective_from!,
      ),
    );
    require(
      e.template === plan.template &&
        e.template_version === '1' &&
        e.event_sequence === '1' &&
        e.zero_effect_reason === null &&
        e.unclassified_money_item_id === item.id &&
        e.effective_on === plan.actualOn &&
        e.period_id === plan.period.id &&
        e.period_generation === plan.period.generation &&
        e.time_zone === plan.period.timeZone &&
        e.reopened_generation === (e.period_generation === '0' ? null : e.period_generation),
    );
    require(
      period.starts_on === plan.period.startsOn &&
        period.through_on === plan.period.throughOn &&
        period.time_zone === plan.period.timeZone &&
        period.operation_id === plan.period.operationId &&
        (period.opening_boundary === 'true') === plan.period.openingBoundary,
    );
    require(
      customerInstant(g.created_at) &&
        typeof captured.businessOn === 'string' &&
        captured.businessOn <= day(g.created_at, text(e, 'time_zone')),
    );
    for (const key of Object.keys(e))
      if (
        key.endsWith('_id') &&
        !['id', 'business_id', 'group_id', 'period_id', 'unclassified_money_item_id'].includes(key)
      )
        require(e[key] === null);
    require(
      external.id === plan.externalEvidence.envelopeId &&
        external.provider_namespace === channel.provider_namespace &&
        external.external_account_id === channel.account_id &&
        external.id_namespace === plan.externalEvidence.identity.namespace &&
        external.external_id === plan.externalEvidence.identity.id &&
        external.raw_reference === plan.externalEvidence.rawReference &&
        external.normalization_rule === 'exact_case_v1' &&
        external.confirmed_on === plan.actualOn &&
        external.signed_cents === plan.externalEvidence.signedCents &&
        external.currency === 'USD' &&
        external.zero_net_receipt_payment_id === null &&
        item.evidence_reference === plan.externalEvidence.evidence.reference &&
        item.evidence_sha256 === plan.externalEvidence.evidence.sha256,
    );
    require(
      movement.event_id === e.id &&
        movement.account_id === channel.account_id &&
        movement.evidence_id === external.id &&
        movement.signed_cents === plan.externalEvidence.signedCents &&
        movement.unclassified_money_item_id === item.id &&
        movement.business_transfer_leg_id === null &&
        movement.opening_transfer_settlement_id === null &&
        movement.money_account_fee_id === null,
    );
    require(movementsFor(text(e, 'id')).length === 1 && eventsFor(text(g, 'id')).length === 1);
    const journals = entriesFor(text(e, 'id'));
    require(journals.length === 1 && journals[0]!.entry_sequence === '1');
    const lines = linesFor(text(journals[0]!, 'id'));
    require(lines.length === 2);
    const expected = plan.journal.map((line, i) => ({
      account: line.accountId,
      purpose: 'unclassified_' + plan.kind + (i === 0 ? '_clearing' : '_money'),
      debit: line.debitCents,
      credit: line.creditCents,
      mapping: i === 0 ? mapping.id : null,
      movement: i === 0 ? null : movement.id,
    }));
    for (const line of expected) {
      const found = lines.filter(
        (row) =>
          row.account_id === line.account &&
          row.purpose === line.purpose &&
          row.debit_cents === line.debit &&
          row.credit_cents === line.credit &&
          row.fixed_mapping_id === line.mapping &&
          row.money_movement_id === line.movement &&
          row.unclassified_money_item_id === item.id,
      );
      require(found.length === 1);
      for (const key of Object.keys(found[0]!))
        if (
          key.endsWith('_id') &&
          ![
            'id',
            'business_id',
            'entry_id',
            'account_id',
            'fixed_mapping_id',
            'money_movement_id',
            'unclassified_money_item_id',
          ].includes(key)
        )
          require(found[0]![key] === null);
    }
    require(
      op.command_type === command &&
        op.state === 'committed' &&
        op.schema_version === '1' &&
        op.result_schema_version === '1' &&
        op.actor_id === item.created_by &&
        op.created_by === item.created_by &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        customerInstant(op.created_at) &&
        customerInstant(op.committed_at) &&
        customerInstant(item.created_at) &&
        customerInstant(e.posted_at) &&
        op.created_at <= item.created_at &&
        item.created_at <= e.posted_at &&
        e.posted_at <= op.committed_at,
    );
    require(
      op.payload_hash === sha([command, 1, capture.businessId, item.created_by, op.recovery_epoch, body]),
    );
    const receipt = {
      schemaVersion: 1,
      businessId: capture.businessId,
      operationId: item.operation_id,
      itemId: item.id,
      ...(incoming ? { fundingOriginId: item.funding_origin_id } : {}),
      eventId: e.id,
      moneyMovementId: movement.id,
      body,
      classificationResolved: false,
      cleanCloseEligible: false,
    };
    require(isDeepStrictEqual(json(op.result), receipt));
    verifyRetainedFinancialSourceAudit(
      rows('crest_private.audit_events'),
      op,
      'unclassified_money_items',
      text(item, 'id'),
      'record',
      text(item, 'reason'),
      receipt,
    );
    require(
      !seenEvents.has(text(e, 'id')) &&
        !seenMovements.has(text(movement, 'id')) &&
        !seenEvidence.has(text(external, 'id')),
    );
    seenEvents.add(text(e, 'id'));
    seenMovements.add(text(movement, 'id'));
    seenEvidence.add(text(external, 'id'));
    if (incoming) {
      deposits++;
      depositCents += BigInt(request.cents);
    } else cents += BigInt(request.cents);
  }
  const additional = new Set<string>(),
    returns = new Set<string>();
  if (typed) {
    for (const r of rows('crest.unclassified_inflow_returns')) {
      additional.add(text(r, 'event_id'));
      returns.add(text(r, 'money_movement_id'));
    }
    for (const d of rows('crest.clearing_decisions'))
      if (d.kind === 'inflow') additional.add(text(d, 'event_id'));
  }
  for (const event of events.values())
    if (
      event.template === 'P33' ||
      ((event.template === 'P35' || event.unclassified_money_item_id !== null) &&
        !additional.has(text(event, 'id')))
    )
      require(seenEvents.has(text(event, 'id')));
  for (const movement of movements.values())
    if (movement.unclassified_money_item_id !== null && !returns.has(text(movement, 'id')))
      require(seenMovements.has(text(movement, 'id')));
  return Object.freeze({
    items: seenEvents.size,
    actualWithdrawals: seenMovements.size - deposits,
    ...(typed ? { actualDeposits: deposits, depositCents: String(depositCents) } : {}),
    cents: cents.toString(),
    reviewedOriginalsVerified: true as const,
    sourceAuthorityVerified: false as const,
    completeBackup: false as const,
  });
}
