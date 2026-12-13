import 'server-only';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import {
  customerUuid as uuid,
  customerInstant,
  customerDate,
  customerVersion,
} from '../customer/customer-contract.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { checkIdentity, physicalText, type CheckChoice } from './physical-money-input.ts';
import { parseBusinessTransferReceipt } from './business-transfer-command-contract.ts';
import { physicalAccount, physicalKind, provider } from './physical-source-evidence.ts';

export function check(v: unknown): asserts v {
  if (!v) throw Error('PHYSICAL_MONEY_HISTORY_REQUIRED');
}
export function key(row: Row, name = 'id') {
  const value = row[name];
  check(uuid(value));
  return value;
}
function text(row: Row, name: string) {
  const value = row[name];
  check(typeof value === 'string');
  return value;
}
function amount(value: unknown) {
  check(typeof value === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(value));
  const n = BigInt(value);
  check(n <= 9223372036854775807n);
  return n;
}
const hash = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
function object(value: unknown): asserts value is Record<string, unknown> {
  check(!!value && typeof value === 'object' && !Array.isArray(value));
}

export type Source = {
  kind: 'payment' | 'failure' | 'transfer';
  row: Row;
  op?: Row;
  audit?: Row;
  group?: Row;
  event?: Row;
  entry?: string;
  lines: Row[];
  moves: Row[];
  lots: Row[];
  components: Row[];
};
export type Instrument = {
  source: CheckChoice['source'];
  account: string;
  available: string;
  issued: string;
  cents: bigint;
  failed: bigint;
  state: 'held' | 'transit' | 'deposited' | 'failed';
  transfer?: string;
  sequence: bigint;
};
export type Book = {
  business: string;
  channels: Map<string, Row>;
  accounts: Map<string, Row>;
  evidence: Map<string, Row>;
  payments: Map<string, Source>;
  items: Map<string, Instrument>;
  identities: Set<string>;
  transfers: Map<string, Row>;
  remaining: Map<string, bigint>;
  links: Map<string, readonly CheckChoice[]>;
};

function operation(book: Book, s: Source) {
  const { op, audit, group, event, row } = s,
    opId = key(row, 'operation_id');
  check(
    op &&
      audit &&
      group &&
      event &&
      s.entry &&
      customerVersion(group.commit_sequence) &&
      customerInstant(op.created_at) &&
      customerInstant(op.committed_at) &&
      customerInstant(row.created_at) &&
      op.created_at <= row.created_at &&
      row.created_at <= op.committed_at &&
      op.state === 'committed' &&
      op.schema_version === '1' &&
      op.created_by === row.created_by &&
      op.actor_id === op.created_by &&
      op.origin === 'manual' &&
      op.import_row_id === null &&
      op.operation_id === opId &&
      group.operation_id === opId &&
      group.created_by === row.created_by &&
      group.recovery_epoch === key(op, 'recovery_epoch') &&
      event.group_id === key(group) &&
      event.effective_on === (s.kind === 'failure' ? row.effective_on : row.actual_on) &&
      event.event_sequence === '1' &&
      event.template_version === '1',
  );
  const result = parseRecoveryJson(text(op, 'result'));
  object(result);
  check(
    result.eventId === key(event) &&
      result.businessId === book.business &&
      String(result.schemaVersion) === op.result_schema_version,
  );
  const entity =
    s.kind === 'payment'
      ? 'payments'
      : s.kind === 'transfer'
        ? 'business_transfer_legs'
        : 'collection_failures';
  check(
    audit.entity_kind === entity &&
      audit.entity_id === key(row) &&
      audit.operation_id === opId &&
      audit.actor_id === row.created_by &&
      audit.created_by === row.created_by &&
      audit.entity_version === '1' &&
      audit.action === (s.kind === 'failure' ? 'adjust_collection' : 'record') &&
      audit.reason === (s.kind === 'payment' ? row.confirmation : row.reason) &&
      audit.origin === 'manual' &&
      audit.import_row_id === null &&
      audit.payload === audit.hash_input &&
      hash(text(audit, 'payload')) === audit.event_hash &&
      text(audit, 'delta') === postgresJsonb({ before: null, after: result, schemaVersion: 1 }),
  );
  const payload = parseRecoveryJson(text(audit, 'payload'));
  object(payload);
  check(
    payload.businessId === book.business &&
      payload.operationId === opId &&
      payload.entityId === row.id &&
      payload.actorId === row.created_by &&
      payload.id === key(audit) &&
      payload.reason === audit.reason &&
      payload.entityKind === entity &&
      payload.action === audit.action &&
      postgresJsonb(payload.delta) === audit.delta,
  );
  check(
    s.lines.length >= 2 &&
      s.lines.reduce((total, l) => total + amount(l.debit_cents) - amount(l.credit_cents), 0n) === 0n,
  );
  return { result, op, group, event };
}
function channel(book: Book, id: string, on: string) {
  const c = book.channels.get(id);
  check(
    c &&
      c.active === 'true' &&
      customerVersion(c.version) &&
      customerDate(c.effective_from) &&
      c.effective_from <= on,
  );
  const a = book.accounts.get(key(c, 'account_id'));
  check(
    a &&
      (physicalKind(c)
        ? physicalAccount(c, a)
        : c.ownership_scope === 'dedicated_business' &&
          (c.kind === 'bank' || c.kind === 'wallet') &&
          a.control_kind === c.kind &&
          a.currency === 'USD' &&
          a.report_role === 'money'),
  );
  return c;
}
function movement(
  book: Book,
  s: Source,
  c: Row,
  signed: bigint,
  ident: string | null,
  on: string,
  purpose: string,
) {
  const m = s.moves.find((x) => x.account_id === c.account_id && x.signed_cents === String(signed));
  check(m && m.evidence_id === ident && m.event_id === s.event?.id);
  const lines = s.lines.filter((l) => l.money_movement_id === key(m));
  const l = lines[0];
  check(
    lines.length === 1 &&
      l &&
      l.purpose === purpose &&
      l.account_id === c.account_id &&
      amount(l.debit_cents) - amount(l.credit_cents) === signed &&
      (signed > 0n ? l.credit_cents === '0' : l.debit_cents === '0'),
  );
  if (ident === null) return null;
  const x = book.evidence.get(ident);
  check(
    x &&
      x.external_account_id === c.account_id &&
      x.provider_namespace === provider(c) &&
      x.signed_cents === String(signed) &&
      x.confirmed_on === on &&
      x.currency === 'USD' &&
      x.normalization_rule === 'exact_case_v1' &&
      physicalText(x.external_id, 200) &&
      physicalText(x.id_namespace, 80) &&
      physicalText(x.raw_reference, 1000),
  );
  return { namespace: x.id_namespace, id: x.external_id, rawReference: x.raw_reference };
}
function verifyPayment(book: Book, s: Source) {
  const p = s.row,
    { result: r, op, group, event } = operation(book, s);
  const on = text(p, 'actual_on'),
    id = key(p),
    c = channel(book, key(p, 'channel_version_id'), on),
    n = amount(p.gross_cents);
  check(
    physicalKind(c) &&
      c.account_id === p.account_id &&
      event.template === 'P03' &&
      event.payment_id === id &&
      op.command_type === 'finance.receipt.record' &&
      r.paymentId === id &&
      r.channelVersionId === c.id &&
      r.accountId === p.account_id &&
      r.customerId === key(p, 'customer_id') &&
      r.actualOn === on &&
      r.grossCents === p.gross_cents &&
      n > 0n &&
      s.moves.length === 1 &&
      s.moves[0]?.id === r.moneyMovementId &&
      s.moves[0]?.evidence_id === r.externalEvidenceId &&
      (r.externalEvidenceId === null || uuid(r.externalEvidenceId)),
  );
  const x = movement(book, s, c, n, r.externalEvidenceId, on, 'receipt_money');
  if (c.kind === 'checks') {
    check(x && x.namespace === 'held_check_v1' && x.id === id && !book.items.has(id));
    const doc = parseRecoveryJson(x.rawReference, 4096);
    const details = JSON.parse(checkIdentity(id, on, doc).rawReference) as {
      datedOn: string;
      payer: string;
      bank: string;
      number: string;
    };
    const identity = JSON.stringify(
      [details.payer, details.bank, details.number].map((v) => v.toLowerCase()),
    );
    check(!book.identities.has(identity) || physicalText(p.distinct_reason, 1000));
    book.identities.add(identity);
    book.items.set(id, {
      source: 'receipt',
      account: key(p, 'account_id'),
      available: on,
      issued: details.datedOn,
      cents: n,
      failed: 0n,
      state: 'held',
      sequence: BigInt(group.commit_sequence!),
    });
  } else check(!x);
  check(Array.isArray(r.applications) && r.applications.length <= 180);
  let total = 0n;
  const applications: Record<string, string> = {};
  for (const app of r.applications) {
    object(app);
    check(
      uuid(app.receivableId) &&
        !Object.hasOwn(applications, app.receivableId) &&
        typeof app.cents === 'string' &&
        amount(app.cents) > 0n,
    );
    total += amount(app.cents);
    applications[app.receivableId] = app.cents;
  }
  const parts: unknown[] = [
    op.command_type,
    r.schemaVersion,
    book.business,
    op.actor_id,
    op.recovery_epoch,
    id,
    p.customer_id,
    c.channel_id,
    BigInt(c.version!),
    on,
    p.gross_cents,
    p.confirmation,
    p.distinct_reason,
    x,
    applications,
  ];
  const held = s.lots.find((l) => l.receipt_event_id === event.id),
    tip = s.lots.find((l) => l.receipt_tip_event_id === event.id);
  check(r.schemaVersion === (tip ? 3 : held ? 2 : 1) && s.lots.length === Number(!!held) + Number(!!tip));
  if (held || tip) parts.push(key((held ?? tip)!, 'mapping_id'));
  if (held) {
    object(r.heldFunds);
    check(
      r.heldFunds.lotId === held.id &&
        r.heldFunds.fundingPartitionId === held.parent_partition_id &&
        r.heldFunds.mappingId === held.mapping_id &&
        r.heldFunds.cents === held.original_cents,
    );
    total += amount(held.original_cents);
  } else check(r.heldFunds === null || r.heldFunds === undefined);
  if (tip) {
    object(r.tip);
    const {
      tipRealizationId,
      inclusiveCents: cents,
      jurisdiction,
      taxProfileId,
      revenueMappingId,
      taxMappingId,
      confirmation,
    } = r.tip;
    check(
      event.tip_realization_id === tipRealizationId &&
        cents === tip.original_cents &&
        (!held || tip.mapping_id === held.mapping_id),
    );
    total += amount(cents);
    parts.push({
      tipRealizationId,
      cents,
      jurisdiction,
      taxProfileId,
      revenueMappingId,
      taxMappingId,
      confirmation,
    });
  }
  check(total === n && op.payload_hash === hash(postgresJsonb(parts)));
}
function verifyFailure(book: Book, s: Source) {
  const f = s.row,
    { result: r, op, event, group } = operation(book, s),
    on = text(f, 'effective_on');
  const payment = book.payments.get(key(f, 'payment_id')),
    c = channel(book, key(f, 'channel_version_id'), on),
    n = amount(f.cents);
  const wrong = f.kind === 'recording_error';
  check(
    payment &&
      op.command_type === 'finance.collection.adjust' &&
      event.template === 'P11' &&
      event.collection_failure_id === f.id &&
      (wrong || f.kind === 'settled_failure') &&
      f.original_event_id === payment.event?.id &&
      r.collectionFailureId === key(f) &&
      r.cents === f.cents &&
      r.originalPaymentId === payment.row.id &&
      r.customerId === payment.row.customer_id &&
      r.kind === f.kind &&
      r.reason === f.reason &&
      r.effectiveOn === on &&
      c.account_id === f.money_account_id &&
      r.moneyAccountId === c.account_id &&
      r.moneyChannelId === c.channel_id &&
      r.moneyChannelVersion === c.version &&
      n > 0n &&
      n <= amount(payment.row.gross_cents) &&
      r.evidenceId === f.evidence_id,
  );
  const item = book.items.get(f.payment_id!);
  if (item) {
    check(
      item.source === 'receipt' && item.available <= on && item.sequence < BigInt(group.commit_sequence!),
    );
    if (item.state === 'held')
      check(c.kind === 'checks' && item.account === c.account_id && n === item.cents);
    else
      check(
        (item.state === 'deposited' || item.state === 'failed') &&
          c.kind === 'bank' &&
          !wrong &&
          item.failed + n <= item.cents,
      );
    item.failed += n;
    item.available = on;
    item.state = 'failed';
  } else
    check(c.kind !== 'checks' && (wrong ? f.money_account_id === payment.row.account_id : c.kind !== 'cash'));
  let identity = null;
  if (wrong) {
    const reversals = s.lines.filter((l) => l.purpose === 'collection_failure_money');
    check(
      s.moves.length === 0 &&
        f.evidence_id === null &&
        r.moneyMovementId === null &&
        reversals.length === 1 &&
        reversals[0]?.money_movement_id === null &&
        reversals[0].account_id === c.account_id &&
        reversals[0].credit_cents === f.cents,
    );
  } else {
    check(s.moves.length === 1 && r.moneyMovementId === s.moves[0]?.id);
    identity = movement(book, s, c, -n, key(f, 'evidence_id'), on, 'collection_failure_money');
  }
  check(
    Array.isArray(r.components) && r.components.length === s.components.length && s.components.length > 0,
  );
  const parts = new Map(s.components.map((p) => [key(p), p]));
  let total = 0n;
  const normalized = r.components.map((item: unknown) => {
    object(item);
    const { kind, sourceId, componentId, firstCent, lastCent } = item;
    check(
      uuid(componentId) &&
        uuid(sourceId) &&
        typeof kind === 'string' &&
        typeof firstCent === 'string' &&
        typeof lastCent === 'string',
    );
    const part = parts.get(componentId);
    check(
      part &&
        parts.delete(componentId) &&
        part.payment_id === f.payment_id &&
        part.first_cent === firstCent &&
        part.last_cent === lastCent &&
        part.root_first_cent === item.rootFirstCent &&
        part.root_last_cent === item.rootLastCent &&
        part.net_cents === item.netCents &&
        part.tax_cents === item.taxCents &&
        (kind === 'allocation'
          ? part.allocation_id
          : kind === 'application'
            ? part.fund_application_id
            : kind === 'funds'
              ? part.fund_lot_id
              : kind === 'tip'
                ? part.tip_realization_id
                : null) === sourceId,
    );
    const size = amount(lastCent) - amount(firstCent) + 1n;
    check(
      size > 0n &&
        size === amount(part.root_last_cent) - amount(part.root_first_cent) + 1n &&
        size === amount(part.net_cents) + amount(part.tax_cents),
    );
    total += size;
    return { kind, sourceId, firstCent, lastCent };
  });
  normalized.sort((a, b) =>
    a.kind < b.kind
      ? -1
      : a.kind > b.kind
        ? 1
        : a.sourceId < b.sourceId
          ? -1
          : a.sourceId > b.sourceId
            ? 1
            : Number(BigInt(a.firstCent) - BigInt(b.firstCent)) ||
              Number(BigInt(a.lastCent) - BigInt(b.lastCent)),
  );
  check(
    total === n &&
      hash(
        postgresJsonb([
          op.command_type,
          1,
          book.business,
          op.actor_id,
          op.recovery_epoch,
          f.id,
          payment.row.id,
          payment.row.customer_id,
          f.kind,
          wrong ? null : c.channel_id,
          wrong ? null : BigInt(c.version!),
          on,
          f.cents,
          f.confirmation,
          f.reason,
          identity,
          normalized,
        ]),
      ) === op.payload_hash,
  );
}

function verifyLeg(book: Book, s: Source) {
  const l = s.row,
    { op, group, result, event } = operation(book, s),
    on = text(l, 'actual_on');
  const transferId = key(l, 'transfer_id'),
    legId = key(l),
    t = book.transfers.get(transferId);
  const origin = channel(book, key(l, 'origin_version_id'), on),
    dest = channel(book, key(l, 'destination_version_id'), on);
  const start = l.kind === 'dispatch' || l.kind === 'same_day',
    returned = l.kind === 'return';
  const gross = amount(l.gross_cents),
    net = l.net_cents === null ? 0n : amount(l.net_cents);
  const previous = book.remaining.get(transferId);
  const r = parseBusinessTransferReceipt(result, book.business, {
    transferId,
    legId,
    operationId: key(l, 'operation_id'),
    recoveryEpoch: key(op, 'recovery_epoch'),
  });
  check(
    t &&
      op.command_type === 'finance.business_transfer.record' &&
      l.unclassified_dispatch_resolution_id === null &&
      t.origin_channel_id === origin.channel_id &&
      t.origin_account_id === origin.account_id &&
      t.destination_channel_id === dest.channel_id &&
      t.destination_account_id === dest.account_id &&
      origin.account_id !== dest.account_id &&
      dest.kind !== 'checks' &&
      (start
        ? previous === undefined && t.gross_cents === l.gross_cents && t.operation_id === l.operation_id
        : previous !== undefined && previous >= gross) &&
      r.kind === l.kind &&
      r.actualOn === l.actual_on &&
      r.grossCents === l.gross_cents &&
      r.netCents === l.net_cents &&
      r.feeCents === l.fee_cents &&
      r.feeState === l.fee_state &&
      event.business_transfer_leg_id === l.id &&
      event.template === (l.kind === 'dispatch' ? 'P17' : l.kind === 'same_day' ? 'P19' : 'P18'),
  );
  const remaining = l.kind === 'dispatch' ? gross : (previous ?? gross) - gross;
  check(r.remainingTransitCents === String(remaining));
  book.remaining.set(transferId, remaining);
  const selection = book.links.get(legId);
  check((origin.kind === 'checks') === !!selection && same(r.checkItems, selection));
  if (selection) {
    check(dest.kind === 'bank' && (!returned || gross === net));
    let moved = 0n;
    for (const choice of selection) {
      const item = book.items.get(choice.id);
      check(
        item &&
          item.source === choice.source &&
          item.account === origin.account_id &&
          item.sequence < BigInt(group.commit_sequence!) &&
          item.issued <= on &&
          item.available <= on &&
          (start ? item.state === 'held' : item.state === 'transit' && item.transfer === transferId),
      );
      moved += item.cents;
      item.state = returned ? 'held' : l.kind === 'dispatch' ? 'transit' : 'deposited';
      item.transfer = transferId;
      item.available = on;
      item.sequence = BigInt(group.commit_sequence!);
    }
    check(moved === gross);
  }
  function side(c: Row, signed: bigint, out: boolean) {
    const x = movement(
      book,
      s,
      c,
      signed,
      key(l, out ? 'outflow_evidence_id' : 'inflow_evidence_id'),
      on,
      out || returned ? 'transfer_origin_money' : 'transfer_destination_money',
    );
    check(
      x &&
        (!physicalKind(c) ||
          (x.id === legId && x.namespace === (out ? 'physical_out_v1' : 'physical_in_v1'))),
    );
    return { ...x, confirmation: text(l, out ? 'outflow_confirmation' : 'inflow_confirmation') };
  }
  check(
    s.moves.length === Number(start) + Number(net > 0n) &&
      s.moves.every((m) => m.business_transfer_leg_id === legId),
  );
  const body = {
    transferId,
    legId,
    kind: l.kind,
    actualOn: on,
    originChannelId: origin.channel_id,
    destinationChannelId: dest.channel_id,
    originVersion: origin.version,
    destinationVersion: dest.version,
    grossCents: l.gross_cents,
    netCents: l.net_cents,
    feeCents: l.fee_cents,
    feeState: l.fee_state,
    feeConfirmation: l.fee_confirmation,
    feeExpectationCents: start ? t.fee_expectation_cents : null,
    expectedRemainingCents: start ? null : String(previous),
    outflowEvidence: start ? side(origin, -gross, true) : null,
    inflowEvidence: net > 0n ? side(returned ? origin : dest, net, false) : null,
    settlementEvidence: { reference: l.settlement_reference, sha256: l.settlement_sha256 },
    reason: l.reason,
    ...(selection && { checkItems: selection }),
  };
  check(
    hash(postgresJsonb([op.command_type, 1, book.business, op.actor_id, op.recovery_epoch, body])) ===
      op.payload_hash,
  );
}

export function replayPhysical(book: Book, transactions: Source[]) {
  const sequence = (s: Source) => {
    check(customerVersion(s.group?.commit_sequence));
    return BigInt(s.group.commit_sequence);
  };
  transactions.sort((a, b) => Number(sequence(a) - sequence(b)));
  let last = 0n;
  for (const source of transactions) {
    const next = sequence(source);
    check(next > last);
    last = next;
    if (source.kind === 'payment') verifyPayment(book, source);
    else if (source.kind === 'failure') verifyFailure(book, source);
    else verifyLeg(book, source);
  }
}
