import {
  physicalContext,
  physicalKind,
  physicalAccount,
  provider,
  indexDepositItems,
} from './physical-source-evidence.ts';
import { verifyOpeningTransferSourceIntegrity } from './opening-transfer-source-integrity.ts';
import { inspectUnclassifiedTransfer } from './unclassified-transfer-source-integrity.ts';
// Independent offline source proof. No database triggers or caller readiness flags.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  customerUuid,
  customerDate,
  customerInstant,
  customerVersion,
} from '../customer/customer-contract.ts';
import { financeAccountReviewReason } from './finance-account-contract.ts';
import {
  businessTransferSourceAdditions,
  businessTransferSourceExtensions,
} from './business-transfer-source-columns.ts';
import { verifyPeriodCloseSourceIntegrity } from './period-close-source-integrity.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseBusinessTransferOutcome } from './business-transfer-command-contract.ts';
type Row = Readonly<Record<string, string | null>>;
function require(value: unknown): asserts value {
  if (!value) throw Error('BUSINESS_TRANSFER_SOURCE_INTEGRITY_REQUIRED');
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const sha = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
function money(value: unknown) {
  require(
    typeof value === 'string' &&
      /^(0|[1-9][0-9]{0,18})$/.test(value) &&
      BigInt(value) <= 9223372036854775807n,
  );
  return BigInt(value);
}
// Only JSON number1 occurs in this closed command/receipt vocabulary. Amounts,
// generations and versions are strings. Match PostgreSQL17 JSONB key ordering.
function jsonb(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    require(value === 1);
    return '1';
  }
  if (Array.isArray(value)) return '[' + value.map(jsonb).join(', ') + ']';
  require(value && typeof value === 'object');
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort(
    (a, b) => Buffer.byteLength(a) - Buffer.byteLength(b) || Buffer.compare(Buffer.from(a), Buffer.from(b)),
  );
  return '{' + keys.map((key) => JSON.stringify(key) + ': ' + jsonb(record[key])).join(', ') + '}';
}
function parsed(value: string | null | undefined) {
  require(typeof value === 'string');
  return parseRecoveryJson(value);
}
function note(value: unknown, max = 1000) {
  require(financeAccountReviewReason(value) && [...value].length <= max);
  return value;
}
export function verifyBusinessTransferSourceIntegrity(capture: CurrentBusinessRows) {
  const profiles = new Set([
    'crest.current-business-rows.v8',
    'crest.current-business-rows.v9',
    'crest.current-business-rows.v10',
    'crest.owner-custody-business-candidate.v1',
    'crest.owner-funding-business-candidate.v1',
    'crest.owner-opening-business-candidate.v1',
    'crest.owner-actual-return-business-candidate.v1',
    'crest.current-business-rows.v15',
    'crest.current-business-rows.v14',
  ]);
  require(profiles.has(capture.profile) && customerUuid(capture.businessId));
  const opening = capture.profile !== 'crest.current-business-rows.v8';
  if (opening) verifyOpeningTransferSourceIntegrity(capture);
  const physical = physicalContext(capture);
  const items = indexDepositItems(
    capture.businessId,
    physical?.sources.find((s) => s.source === 'crest.deposit_check_items')?.rows ?? [],
  );
  verifyPeriodCloseSourceIntegrity(capture);
  const sources = new Map(capture.sources.map((source) => [source.source, source]));
  require(sources.size === capture.sources.length);
  const rows = (source: string) => {
    const value = sources.get(source);
    require(value);
    return value.rows;
  };
  for (const descriptor of businessTransferSourceAdditions) {
    const source = sources.get(descriptor.source);
    require(source && isDeepStrictEqual(source.columns, descriptor.columns));
  }
  for (const descriptor of businessTransferSourceExtensions) {
    const source = sources.get(descriptor.source);
    require(source && descriptor.columns.every((column) => source.columns.includes(column)));
  }
  for (const source of sources.values())
    for (const row of source.rows)
      require(
        (source.source === 'crest.businesses' ? row.id : row.business_id) === capture.businessId &&
          Object.keys(row).length === source.columns.length &&
          source.columns.every(
            (key) => Object.hasOwn(row, key) && (row[key] === null || typeof row[key] === 'string'),
          ),
      );
  function index(source: string, key = 'id') {
    const map = new Map<string, Row>();
    for (const row of rows(source)) {
      const id = text(row, key);
      require(!map.has(id));
      map.set(id, row);
    }
    return map;
  }
  const transfers = index('crest.business_money_transfers'),
    legs = index('crest.business_transfer_legs'),
    accounts = index('crest.accounts'),
    channels = index('crest.money_channel_versions'),
    mappings = index('crest.account_mapping_versions'),
    groups = index('crest.atomic_finance_groups'),
    events = index('crest.financial_events'),
    entries = index('crest.journal_entries'),
    movements = index('crest.money_movements'),
    evidence = index('crest.external_money_evidence'),
    operations = index('crest_private.operations', 'operation_id');
  const periods = index('crest.accounting_periods'),
    audits = rows('crest_private.audit_events'),
    lines = rows('crest.journal_lines');
  // Build each join once. Transfers must not re-scan all journal lines,
  // events, and operations for every movement.
  function group(values: Iterable<Row>, key: string) {
    const index = new Map<string, Row[]>();
    for (const row of values) {
      const id = row[key];
      if (typeof id !== 'string') continue;
      const list = index.get(id);
      if (list) list.push(row);
      else index.set(id, [row]);
    }
    return (value: string) => index.get(value) ?? [];
  }
  for (const legId of items.keys()) require(legs.has(legId));
  const legsFor = group(legs.values(), 'transfer_id');
  const postedFor = group(events.values(), 'business_transfer_leg_id');
  const groupEvents = group(events.values(), 'group_id');
  const movementsFor = group(movements.values(), 'event_id');
  const journalFor = group(entries.values(), 'event_id');
  const linesFor = group(lines, 'entry_id');
  const auditFor = group(audits, 'operation_id');
  const groupsFor = group(groups.values(), 'operation_id');
  const versionsOf = group(channels.values(), 'channel_id');
  const mappingsFor = group(mappings.values(), 'purpose');
  const externalKeys = new Set<string>();
  for (const e of evidence.values()) {
    const identity = JSON.stringify([
      e.provider_namespace,
      e.external_account_id,
      e.id_namespace,
      e.external_id,
    ]);
    require(!externalKeys.has(identity));
    externalKeys.add(identity);
  }
  const seenOps = new Set<string>(),
    seenEvents = new Set<string>(),
    seenAudit = new Set<string>();
  let totalPrincipal = 0n,
    remainingPrincipal = 0n;
  for (const t of transfers.values()) {
    require(
      customerUuid(t.id) &&
        customerUuid(t.operation_id) &&
        customerUuid(t.created_by) &&
        customerInstant(t.created_at) &&
        money(t.gross_cents) > 0n &&
        (t.fee_expectation_cents === null || money(t.fee_expectation_cents) >= 0n) &&
        t.origin_channel_id !== t.destination_channel_id &&
        t.origin_account_id !== t.destination_account_id,
    );
    const history = legsFor(text(t, 'id'));
    const initial = history.filter((row) => row.kind === 'dispatch' || row.kind === 'same_day');
    require(initial.length === 1 && history.length <= 10000);
    const first = initial[0]!;
    require(
      first.gross_cents === t.gross_cents &&
        first.operation_id === t.operation_id &&
        first.created_by === t.created_by &&
        first.created_at! >= t.created_at!,
    );
    const unclassified = inspectUnclassifiedTransfer(capture, t, first);
    const eventsForLeg = new Map<string, Row>();
    for (const l of history) {
      const found = l === first && unclassified ? [unclassified.event] : postedFor(text(l, 'id'));
      require(found.length === 1);
      eventsForLeg.set(text(l, 'id'), found[0]!);
    }
    history.sort((a, b) => {
      const ga = groups.get(text(eventsForLeg.get(text(a, 'id'))!, 'group_id')),
        gb = groups.get(text(eventsForLeg.get(text(b, 'id'))!, 'group_id'));
      require(ga && gb);
      return BigInt(text(ga, 'commit_sequence')) < BigInt(text(gb, 'commit_sequence')) ? -1 : 1;
    });
    require(history[0] === first && (first.kind !== 'same_day' || history.length === 1));
    let remaining = money(t.gross_cents),
      appliedCorrections = 0n;
    let transitAccount: string | null = null;
    for (const l of history) {
      const e = eventsForLeg.get(text(l, 'id'))!,
        g = groups.get(text(e, 'group_id')),
        op = operations.get(text(l, 'operation_id'));
      require(
        g &&
          op &&
          customerUuid(l.id) &&
          !seenOps.has(text(l, 'operation_id')) &&
          !seenEvents.has(text(e, 'id')) &&
          customerUuid(l.created_by) &&
          customerInstant(l.created_at) &&
          customerDate(l.actual_on) &&
          l.actual_on >= text(first, 'actual_on') &&
          note(l.reason) &&
          note(l.settlement_reference, 200) &&
          hash(l.settlement_sha256),
      );
      seenOps.add(text(l, 'operation_id'));
      seenEvents.add(text(e, 'id'));
      if (unclassified) {
        const prior = unclassified.reversals
            .filter((row) => row.sequence < BigInt(text(g, 'commit_sequence')))
            .reduce((sum, row) => sum + row.cents, 0n),
          additional = prior - appliedCorrections;
        require(additional >= 0n && additional <= remaining);
        remaining -= additional;
        appliedCorrections = prior;
      }
      const kind = text(l, 'kind');
      require(['dispatch', 'arrival', 'return', 'same_day'].includes(kind));
      const gross = money(l.gross_cents);
      require(gross > 0n);
      const isInitial = l === first,
        net = l.net_cents === null ? null : money(l.net_cents),
        fee = l.fee_cents === null ? null : money(l.fee_cents),
        before = remaining;
      require(isInitial === (kind === 'dispatch' || kind === 'same_day'));
      if (isInitial && unclassified) {
        transitAccount = unclassified.transitAccountId;
        seenAudit.add(unclassified.auditId);
        continue;
      }
      if (kind === 'dispatch')
        require(
          net === null &&
            fee === null &&
            l.fee_state === null &&
            l.fee_confirmation === null &&
            l.fee_mapping_id === null,
        );
      else {
        require(
          net !== null &&
            fee !== null &&
            gross === net + fee &&
            (l.fee_state === 'confirmed' ||
              (l.fee_state === 'unconfirmed' && fee === 0n && l.fee_confirmation === null)),
        );
        if (l.fee_state === 'confirmed') note(l.fee_confirmation);
        if (!isInitial) {
          require(gross <= remaining);
          remaining -= gross;
        } else remaining = 0n;
      }
      const origin = channels.get(text(l, 'origin_version_id')),
        destination = channels.get(text(l, 'destination_version_id'));
      require(origin && destination);
      const checkItems = items.get(l.id);
      require(
        (origin.kind === 'checks') === !!checkItems &&
          destination.kind !== 'checks' &&
          (!checkItems ||
            (destination.kind === 'bank' && !unclassified && (kind !== 'return' || net === gross))),
      );
      const selection = checkItems ? { checkItems } : {};
      if (unclassified && kind === 'arrival') require(origin.id === first.origin_version_id);
      for (const [c, channelId, accountId, date] of [
        [
          origin,
          t.origin_channel_id,
          t.origin_account_id,
          kind === 'arrival' ? (unclassified?.originalWithdrawalOn ?? first.actual_on) : l.actual_on,
        ],
        [
          destination,
          t.destination_channel_id,
          t.destination_account_id,
          kind === 'return' ? first.actual_on : l.actual_on,
        ],
      ] as const) {
        const a = accounts.get(text(c, 'account_id'));
        require(
          a &&
            c.channel_id === channelId &&
            c.account_id === accountId &&
            (physicalKind(c)
              ? physical && physicalAccount(c, a)
              : c.ownership_scope === 'dedicated_business' && ['bank', 'wallet'].includes(text(c, 'kind'))) &&
            c.active === 'true' &&
            c.effective_from! <= date! &&
            customerVersion(c.version) &&
            a.account_type === 'asset' &&
            a.normal_side === 'debit' &&
            a.currency === 'USD' &&
            a.report_role === 'money' &&
            a.control_kind === c.kind,
        );
        if (!physicalKind(c))
          require(
            c.kind === 'bank'
              ? /^100[0-9]([.-][A-Za-z0-9]+)*$/.test(text(a, 'code'))
              : /^(1030|1040|1050|1090)([.-][A-Za-z0-9]+)*$/.test(text(a, 'code')),
          );
        require(
          !versionsOf(channelId!).some(
            (other) => other.effective_from! <= date! && other.effective_from! > c.effective_from!,
          ),
        );
      }
      const transit = l.transit_mapping_id === null ? null : mappings.get(text(l, 'transit_mapping_id')),
        feeMapping = l.fee_mapping_id === null ? null : mappings.get(text(l, 'fee_mapping_id'));
      function mapped(
        m: Row | undefined | null,
        purpose: string,
        code: string,
        type: string,
        control: string | null,
      ) {
        require(m && m.purpose === purpose && m.effective_from! <= l.actual_on!);
        const a = accounts.get(text(m, 'account_id'));
        require(
          a &&
            a.code === code &&
            a.account_type === type &&
            a.normal_side === 'debit' &&
            a.control_kind === control &&
            a.currency === 'USD' &&
            a.id !== t.origin_account_id &&
            a.id !== t.destination_account_id,
        );
        require(
          !mappingsFor(purpose).some(
            (other) => other.effective_from! <= l.actual_on! && other.effective_from! > m.effective_from!,
          ),
        );
        return text(a, 'id');
      }
      if (kind === 'same_day') require(l.transit_mapping_id === null);
      else {
        const account = mapped(transit, 'transfer_transit', '1060', 'asset', 'transfer_transit');
        if (isInitial) transitAccount = account;
        else require(account === transitAccount);
      }
      const feeAccount = fee !== null && fee > 0n ? mapped(feeMapping, 'fee', '5300', 'expense', null) : null;
      if (feeAccount === null) require(l.fee_mapping_id === null);
      else require(feeAccount !== transitAccount);
      const period = periods.get(text(e, 'period_id'));
      require(
        period &&
          e.effective_on === l.actual_on &&
          e.time_zone === period.time_zone &&
          e.effective_on! >= period.starts_on! &&
          e.effective_on! <= period.through_on! &&
          customerVersion(e.period_generation, true) &&
          BigInt(e.period_generation) % 2n === 0n &&
          e.reopened_generation === (e.period_generation === '0' ? null : e.period_generation) &&
          (e.period_generation === '0' ||
            rows('crest.accounting_period_locks').some(
              (lock) =>
                lock.period_id === e.period_id &&
                lock.generation === e.period_generation &&
                lock.state === 'reopened',
            )) &&
          e.zero_effect_reason === null &&
          e.template_version === '1' &&
          e.event_sequence === '1' &&
          e.template === (kind === 'dispatch' ? 'P17' : kind === 'same_day' ? 'P19' : 'P18') &&
          customerInstant(e.posted_at) &&
          e.posted_at >= l.created_at!,
      );
      for (const key of Object.keys(e))
        if (
          key.endsWith('_id') &&
          !['id', 'business_id', 'group_id', 'period_id', 'business_transfer_leg_id'].includes(key)
        )
          require(e[key] === null);
      require(
        g.operation_id === l.operation_id &&
          g.created_by === l.created_by &&
          g.recovery_epoch === op.recovery_epoch &&
          customerVersion(g.commit_sequence) &&
          groupEvents(text(g, 'id')).length === 1,
      );
      const expectedMoves: { accountId: string; evidenceId: string; signed: string }[] = [];
      function identity(
        id: string | null | undefined,
        channel: Row,
        signed: bigint,
        confirmation: string | null | undefined,
      ) {
        require(customerUuid(id));
        const ev = evidence.get(id);
        require(
          ev &&
            ev.external_account_id === channel.account_id &&
            ev.provider_namespace === provider(channel) &&
            (!physicalKind(channel) ||
              (ev.id_namespace === (signed < 0n ? 'physical_out_v1' : 'physical_in_v1') &&
                ev.external_id === l.id)) &&
            ev.signed_cents === signed.toString() &&
            ev.confirmed_on === l.actual_on &&
            ev.normalization_rule === 'exact_case_v1' &&
            ev.currency === 'USD' &&
            /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(text(ev, 'id_namespace')),
        );
        note(ev.external_id, 200);
        note(ev.raw_reference);
        note(confirmation);
        expectedMoves.push({
          accountId: text(channel, 'account_id'),
          evidenceId: id,
          signed: signed.toString(),
        });
        return {
          namespace: ev.id_namespace,
          id: ev.external_id,
          rawReference: ev.raw_reference,
          confirmation,
        };
      }
      const outflow =
        kind === 'dispatch' || kind === 'same_day'
          ? identity(l.outflow_evidence_id, origin, -gross, l.outflow_confirmation)
          : null;
      if (outflow === null) require(l.outflow_evidence_id === null && l.outflow_confirmation === null);
      const inflow =
        net !== null && net > 0n
          ? identity(
              l.inflow_evidence_id,
              kind === 'return' ? origin : destination,
              net,
              l.inflow_confirmation,
            )
          : null;
      if (inflow === null) require(l.inflow_evidence_id === null && l.inflow_confirmation === null);
      const actualMoves = movementsFor(text(e, 'id'));
      require(actualMoves.length === expectedMoves.length);
      for (const expected of expectedMoves)
        require(
          actualMoves.filter(
            (row) =>
              row.business_transfer_leg_id === l.id &&
              row.account_id === expected.accountId &&
              row.evidence_id === expected.evidenceId &&
              row.signed_cents === expected.signed,
          ).length === 1,
        );
      const journal = journalFor(text(e, 'id'));
      require(journal.length === 1 && journal[0]!.entry_sequence === '1');
      const expectedLines: {
        account: string;
        purpose: string;
        debit: string;
        credit: string;
        mapping: string | null;
        movement: string | null;
      }[] = [];
      for (const m of actualMoves)
        expectedLines.push({
          account: text(m, 'account_id'),
          purpose:
            BigInt(text(m, 'signed_cents')) < 0n || kind === 'return'
              ? 'transfer_origin_money'
              : 'transfer_destination_money',
          debit: BigInt(text(m, 'signed_cents')) > 0n ? text(l, 'net_cents') : '0',
          credit: BigInt(text(m, 'signed_cents')) < 0n ? gross.toString() : '0',
          mapping: null,
          movement: text(m, 'id'),
        });
      if (kind !== 'same_day')
        expectedLines.push({
          account: transitAccount!,
          purpose: 'transfer_transit',
          debit: kind === 'dispatch' ? gross.toString() : '0',
          credit: kind === 'dispatch' ? '0' : gross.toString(),
          mapping: text(l, 'transit_mapping_id'),
          movement: null,
        });
      if (feeAccount)
        expectedLines.push({
          account: feeAccount,
          purpose: 'transfer_fee',
          debit: fee!.toString(),
          credit: '0',
          mapping: text(l, 'fee_mapping_id'),
          movement: null,
        });
      const actualLines = linesFor(text(journal[0]!, 'id'));
      require(actualLines.length === expectedLines.length);
      for (const expected of expectedLines)
        require(
          actualLines.filter(
            (row) =>
              row.business_transfer_leg_id === l.id &&
              row.account_id === expected.account &&
              row.purpose === expected.purpose &&
              row.debit_cents === expected.debit &&
              row.credit_cents === expected.credit &&
              row.fixed_mapping_id === expected.mapping &&
              row.money_movement_id === expected.movement,
          ).length === 1,
        );
      for (const line of actualLines)
        for (const key of Object.keys(line))
          if (
            key.endsWith('_id') &&
            ![
              'id',
              'business_id',
              'entry_id',
              'account_id',
              'fixed_mapping_id',
              'money_movement_id',
              'business_transfer_leg_id',
            ].includes(key)
          )
            require(line[key] === null);
      const receipt = {
        ...selection,
        schemaVersion: 1,
        businessId: capture.businessId,
        transferId: t.id,
        legId: l.id,
        operationId: l.operation_id,
        kind,
        actualOn: l.actual_on,
        grossCents: l.gross_cents,
        netCents: l.net_cents,
        feeState: l.fee_state,
        feeCents: l.fee_cents,
        eventId: e.id,
        remainingTransitCents: remaining.toString(),
      };
      require(
        op.command_type === 'finance.business_transfer.record' &&
          op.state === 'committed' &&
          op.schema_version === '1' &&
          op.result_schema_version === '1' &&
          op.actor_id === l.created_by &&
          op.created_by === l.created_by &&
          op.origin === 'manual' &&
          op.import_row_id === null &&
          customerUuid(op.recovery_epoch) &&
          customerInstant(op.created_at) &&
          customerInstant(op.committed_at) &&
          op.created_at <= l.created_at! &&
          op.committed_at >= e.posted_at! &&
          isDeepStrictEqual(parsed(op.result), receipt),
      );
      const body = {
        ...selection,
        transferId: t.id,
        legId: l.id,
        kind,
        actualOn: l.actual_on,
        originChannelId: t.origin_channel_id,
        destinationChannelId: t.destination_channel_id,
        originVersion: origin.version,
        destinationVersion: destination.version,
        grossCents: l.gross_cents,
        netCents: l.net_cents,
        feeState: l.fee_state,
        feeCents: l.fee_cents,
        feeConfirmation: l.fee_confirmation,
        feeExpectationCents: isInitial ? t.fee_expectation_cents : null,
        expectedRemainingCents: isInitial ? null : before.toString(),
        outflowEvidence: outflow,
        inflowEvidence: inflow,
        settlementEvidence: { reference: l.settlement_reference, sha256: l.settlement_sha256 },
        reason: l.reason,
      };
      require(
        sha(
          jsonb([
            'finance.business_transfer.record',
            1,
            capture.businessId,
            l.created_by,
            op.recovery_epoch,
            body,
          ]),
        ) === op.payload_hash,
      );
      const foundAudits = auditFor(text(l, 'operation_id'));
      require(foundAudits.length === 1);
      const a = foundAudits[0]!;
      const delta = { schemaVersion: 1, before: null, after: receipt };
      require(
        a.actor_id === l.created_by &&
          a.created_by === l.created_by &&
          a.entity_kind === 'business_transfer_legs' &&
          a.entity_id === l.id &&
          a.entity_version === '1' &&
          a.action === 'record' &&
          a.reason === l.reason &&
          a.origin === 'manual' &&
          a.import_row_id === null &&
          isDeepStrictEqual(parsed(a.delta), delta) &&
          customerInstant(a.recorded_at) &&
          a.created_at === a.recorded_at &&
          a.recorded_at >= l.created_at! &&
          a.recorded_at <= op.committed_at,
      );
      const payload = {
        schemaVersion: 1,
        hashFormat: 'pg17-jsonb-text-utf8-v1',
        id: a.id,
        businessId: a.business_id,
        operationId: a.operation_id,
        actorId: a.actor_id,
        createdBy: a.created_by,
        entityKind: a.entity_kind,
        entityId: a.entity_id,
        entityVersion: a.entity_version,
        action: a.action,
        reason: a.reason,
        delta,
        origin: a.origin,
        importRowId: a.import_row_id,
        databasePrincipal: a.database_principal,
        recordedAt: a.recorded_at,
        effectiveAt: a.effective_at,
      };
      require(
        a.hash_input === a.payload &&
          sha(text(a, 'hash_input')) === a.event_hash &&
          isDeepStrictEqual(parsed(a.payload), payload),
      );
      seenAudit.add(text(a, 'id'));
    }
    if (unclassified) {
      const total = unclassified.reversals.reduce((sum, row) => sum + row.cents, 0n),
        additional = total - appliedCorrections;
      require(additional >= 0n && additional <= remaining);
      remaining -= additional;
    }
    totalPrincipal += money(t.gross_cents);
    remainingPrincipal += remaining;
  }
  for (const l of legs.values())
    require(transfers.has(text(l, 'transfer_id')) && seenOps.has(text(l, 'operation_id')));
  for (const e of events.values()) {
    if (e.business_transfer_leg_id === null)
      require(
        !['P17', 'P18', 'P19'].includes(text(e, 'template')) ||
          (opening && e.template === 'P18' && customerUuid(e.opening_transfer_settlement_id)),
      );
    else require(legs.has(text(e, 'business_transfer_leg_id')) && seenEvents.has(text(e, 'id')));
  }
  for (const m of movements.values())
    require(
      m.business_transfer_leg_id === (events.get(text(m, 'event_id'))?.business_transfer_leg_id ?? null),
    );
  for (const l of lines) {
    const entry = entries.get(text(l, 'entry_id'));
    require(
      entry &&
        l.business_transfer_leg_id ===
          (events.get(text(entry, 'event_id'))?.business_transfer_leg_id ?? null),
    );
  }
  for (const o of operations.values())
    if (o.command_type === 'finance.business_transfer.record') require(seenOps.has(text(o, 'operation_id')));
  let retirements = 0;
  for (const op of operations.values())
    if (op.command_type === 'finance.business_transfer.retire') {
      require(
        !seenOps.has(text(op, 'operation_id')) &&
          op.state === 'committed' &&
          op.schema_version === '1' &&
          op.result_schema_version === '1' &&
          customerUuid(op.actor_id) &&
          op.created_by === op.actor_id &&
          op.origin === 'manual' &&
          op.import_row_id === null &&
          customerInstant(op.created_at) &&
          customerInstant(op.committed_at) &&
          op.created_at <= op.committed_at &&
          customerUuid(op.recovery_epoch),
      );
      const r = parsed(op.result);
      require(r && typeof r === 'object' && !Array.isArray(r));
      const decision = r as Record<string, unknown>;
      const original = {
        operationId: text(op, 'operation_id'),
        recoveryEpoch: decision.originalEpoch,
        transferId: decision.transferId,
        legId: decision.legId,
      };
      require(
        customerUuid(original.recoveryEpoch) &&
          customerUuid(original.transferId) &&
          customerUuid(original.legId),
      );
      const outcome = parseBusinessTransferOutcome(
        { state: 'retired', receipt: r },
        capture.businessId,
        {
          operationId: original.operationId,
          recoveryEpoch: original.recoveryEpoch,
          transferId: original.transferId,
          legId: original.legId,
        },
        text(op, 'recovery_epoch'),
        'lookup',
      );
      require(outcome.state === 'retired' && outcome.receipt.reviewEpoch === op.recovery_epoch);
      require(groupsFor(op.operation_id!).length === 0);
      const found = auditFor(text(op, 'operation_id'));
      require(found.length === 1);
      const a = found[0]!,
        delta = { schemaVersion: 1, before: null, after: r };
      require(
        a.id === outcome.receipt.auditEventId &&
          a.actor_id === op.actor_id &&
          a.created_by === op.actor_id &&
          a.entity_kind === 'operations' &&
          a.entity_id === op.id &&
          a.entity_version === '1' &&
          a.action === 'retire' &&
          note(a.reason) &&
          a.origin === 'manual' &&
          a.import_row_id === null &&
          customerInstant(a.recorded_at) &&
          a.created_at === a.recorded_at &&
          a.recorded_at >= op.created_at &&
          a.recorded_at <= op.committed_at &&
          isDeepStrictEqual(parsed(a.delta), delta),
      );
      require(
        sha(jsonb(['finance.business_transfer.retire', 1, capture.businessId, op.actor_id, r, a.reason])) ===
          op.payload_hash,
      );
      const payload = {
        schemaVersion: 1,
        hashFormat: 'pg17-jsonb-text-utf8-v1',
        id: a.id,
        businessId: a.business_id,
        operationId: a.operation_id,
        actorId: a.actor_id,
        createdBy: a.created_by,
        entityKind: a.entity_kind,
        entityId: a.entity_id,
        entityVersion: a.entity_version,
        action: a.action,
        reason: a.reason,
        delta,
        origin: a.origin,
        importRowId: a.import_row_id,
        databasePrincipal: a.database_principal,
        recordedAt: a.recorded_at,
        effectiveAt: a.effective_at,
      };
      require(
        a.hash_input === a.payload &&
          sha(text(a, 'hash_input')) === a.event_hash &&
          isDeepStrictEqual(parsed(a.payload), payload),
      );
      seenAudit.add(text(a, 'id'));
      retirements++;
    }
  for (const a of audits)
    if (
      a.entity_kind === 'business_transfer_legs' ||
      operations.get(a.operation_id ?? '')?.command_type === 'finance.business_transfer.retire'
    )
      require(seenAudit.has(text(a, 'id')));
  return Object.freeze({
    transfers: transfers.size,
    legs: legs.size,
    retirements,
    principalCents: totalPrincipal.toString(),
    remainingTransitCents: remainingPrincipal.toString(),
    assurance: 'internal_consistency_only' as const,
    completeBackup: false as const,
  });
}
