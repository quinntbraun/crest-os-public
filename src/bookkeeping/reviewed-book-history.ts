import 'server-only';
import { createHash } from 'node:crypto';
import {
  customerUuid as uuid,
  customerInstant as instant,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { financeAccountReviewReason as reason } from './finance-account-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { bookRecord, bookHash, parseBookInput, type BookKind } from './reviewed-book-input.ts';
import { verifyBookReview } from './reviewed-book-command.ts';
import { reviewedBookTemplates } from './reviewed-book-journal.ts';
import type { BookLine } from './reviewed-book-read.ts';

function check(v: unknown): asserts v {
  if (!v) throw Error('REVIEWED_BOOK_HISTORY_REQUIRED');
}
const digest = (v: unknown) => createHash('sha256').update(postgresJsonb(v)).digest('hex');
function object(text: unknown) {
  check(typeof text === 'string');
  const value: unknown = JSON.parse(text);
  check(bookRecord(value) && postgresJsonb(value) === text);
  return value;
}
function id(row: Row, key = 'id') {
  const value = row[key];
  check(uuid(value));
  return value;
}
function unique<T>(records: Map<string, T>, key: string, value: T) {
  check(!records.has(key));
  records.set(key, value);
}
function expect(records: Map<string, string>, key: string, value: string) {
  check(!records.has(key) || records.get(key) === value);
  records.set(key, value);
}
type Source = {
  id: string;
  event: string;
  operation: string;
  actor: string;
  epoch: string;
  created: string;
  kind: BookKind;
  period: string;
  template: string;
  generation: string;
  timeZone: string;
  date: string;
  cents: string;
  reason: string;
  receipt: string;
  payload: string;
  lines: readonly BookLine[];
  remaining: BookLine[];
  movement?: string;
  evidence?: string;
  groupCreated?: string;
  entry?: string;
  funding?: string;
  paid?: Record<string, string | null>;
  money?: { account: string; amount: string; proof: string };
};
const projection = (line: BookLine) => [
  line.purpose,
  line.accountId,
  line.mappingId,
  line.debitCents,
  line.creditCents,
];
const original = (source: Source) => digest(source.lines.map(projection));
const inverse = (source: Source) =>
  digest(source.lines.map((l) => projection({ ...l, debitCents: l.creditCents, creditCents: l.debitCents })));

function readSource(row: Row, business: string): Source {
  const key = id(row),
    operation = id(row, 'operation_id'),
    event = id(row, 'event_id'),
    actor = id(row, 'created_by');
  const { source_sha256: hash, created_at: created, ...fields } = row,
    body = object(row.request),
    raw = object(row.review);
  check(
    row.business_id === business &&
      bookHash(hash) &&
      instant(created) &&
      key !== operation &&
      uuid(raw.recoveryEpoch) &&
      uuid(raw.periodId),
  );
  const input = parseBookInput(body.input),
    epoch = raw.recoveryEpoch;
  check(
    digest(['crest.book.v1', { ...fields, cents: BigInt(row.cents!), request: body, review: raw }]) === hash,
  );
  check(
    postgresJsonb({
      schemaVersion: 1,
      mode: 'post',
      id: key,
      approvedBy: actor,
      businessId: business,
      input,
      reviewSha256: raw.sha256,
    }) === row.request,
  );
  check(
    input.kind === row.kind &&
      input.cents === row.cents &&
      input.effectiveOn === row.effective_on &&
      input.costLineId === row.cost_line_id &&
      input.reversesId === row.reverses_id &&
      input.schedule.sha256 === row.schedule_sha256 &&
      input.itemReference === row.item_reference,
  );
  const review = verifyBookReview(raw, input, business, epoch, actor);
  const receipt = {
    schemaVersion: 1,
    state: 'posted',
    businessId: business,
    actorId: actor,
    recoveryEpoch: epoch,
    operationId: operation,
    id: key,
    eventId: event,
    kind: input.kind,
    template: review.template,
    costLineId: input.costLineId,
    reversesId: input.reversesId,
    cents: input.cents,
    effectiveOn: input.effectiveOn,
    sourceSha256: hash,
  };
  const source: Source = {
    id: key,
    event,
    operation,
    actor,
    epoch,
    created,
    kind: input.kind,
    period: raw.periodId,
    template: review.template,
    generation: review.generation,
    timeZone: review.timeZone,
    date: input.effectiveOn,
    cents: input.cents,
    reason: input.reason,
    lines: review.lines,
    remaining: [...review.lines],
    receipt: postgresJsonb(receipt),
    payload: digest(['finance.books.post', 1, business, actor, epoch, body]),
  };
  if (bookRecord(raw.money)) {
    const transfer = input.detail.money;
    check(
      bookRecord(transfer) &&
        uuid(raw.money.accountId) &&
        typeof raw.money.signedCents === 'string' &&
        uuid(raw.money.versionId),
    );
    source.money = {
      account: raw.money.accountId,
      amount: raw.money.signedCents,
      proof: digest([
        raw.money.providerNamespace,
        raw.money.accountId,
        transfer.idNamespace,
        transfer.externalId,
        transfer.rawReference,
        'exact_case_v1',
        input.effectiveOn,
        raw.money.signedCents,
        'USD',
        null,
      ]),
    };
    if (input.kind === 'split_purchase') {
      const d = input.detail,
        first = review.lines[0]!;
      source.paid = {
        expense_id: input.targetId,
        expense_revision: String(d.revision),
        incurred_on: input.effectiveOn,
        paid_on: input.effectiveOn,
        gross_cents: input.cents,
        purchase_tax_cents: String(d.taxCents),
        purchase_tax_treatment: String(d.taxTreatment),
        mapping_id: first.mappingId,
        expense_account_id: first.accountId,
        channel_version_id: raw.money.versionId,
        money_account_id: raw.money.accountId,
        receipt_id: d.receiptId as string | null,
        receipt_revision: d.receiptId ? '2' : null,
        missing_receipt_reason: d.missingReceiptReason as string | null,
        unknown_vendor_reason: d.unknownVendorReason as string | null,
        review_reason: input.reason,
        operation_id: operation,
        created_by: actor,
      };
    }
  }
  const funding = input.kind === 'owner_deposit' ? 'contribution' : input.detail.funding;
  check((raw.funding ?? null) === (funding ?? null));
  if (funding)
    source.funding = funding === 'contribution' ? 'crest.owner_contribution_lots' : 'crest.owner_obligations';
  return source;
}

type Audit = { actor: string; receipt: string; action: string; reason: string; key: string };
function auditEntry(row: Row): Audit {
  const actor = id(row, 'actor_id'),
    key = id(row, 'entity_id'),
    delta = object(row.delta);
  check(
    exact(delta, ['schemaVersion', 'before', 'after']) &&
      delta.schemaVersion === 1 &&
      delta.before === null &&
      bookRecord(delta.after),
  );
  check(
    row.created_by === actor &&
      row.entity_version === '1' &&
      row.origin === 'manual' &&
      row.import_row_id === null &&
      reason(row.reason) &&
      (row.action === 'post' || row.action === 'retire') &&
      delta.after.id === key,
  );
  return { actor, key, action: row.action, reason: row.reason, receipt: postgresJsonb(delta.after) };
}
function operation(row: Row, audit: Audit, source: Source | undefined) {
  const business = id(row, 'business_id'),
    actor = id(row, 'actor_id'),
    op = id(row, 'operation_id'),
    epoch = id(row, 'recovery_epoch');
  check(
    row.state === 'committed' &&
      row.schema_version === '1' &&
      row.result_schema_version === '1' &&
      actor === row.created_by &&
      row.origin === 'manual' &&
      row.import_row_id === null &&
      row.result === audit.receipt &&
      actor === audit.actor &&
      row.command_type === 'finance.books.' + audit.action,
  );
  if (source) {
    check(
      audit.action === 'post' &&
        audit.key === source.id &&
        actor === source.actor &&
        source.epoch === epoch &&
        source.payload === row.payload_hash &&
        source.receipt === row.result &&
        source.reason === audit.reason,
    );
  } else {
    const receipt = object(row.result);
    check(audit.action === 'retire' && uuid(receipt.recoveryEpoch) && op !== audit.key);
    check(
      row.result ===
        postgresJsonb({
          schemaVersion: 1,
          state: 'retired',
          businessId: business,
          actorId: actor,
          operationId: op,
          id: audit.key,
          recoveryEpoch: receipt.recoveryEpoch,
          reviewEpoch: epoch,
        }),
    );
    const body = {
      schemaVersion: 1,
      businessId: business,
      id: audit.key,
      mode: 'retire',
      approvedBy: actor,
      originalEpoch: receipt.recoveryEpoch,
      reason: audit.reason,
    };
    check(row.payload_hash === digest([row.command_type, 1, business, actor, epoch, body]));
  }
}

const lineKeys = new Set(
  'business_id id entry_id purpose account_id fixed_mapping_id debit_cents credit_cents money_movement_id'.split(
    ' ',
  ),
);
function consumeLine(source: Source, row: Row) {
  const i = source.remaining.findIndex(
    (l) =>
      l.purpose === row.purpose &&
      l.accountId === row.account_id &&
      l.mappingId === row.fixed_mapping_id &&
      l.debitCents === row.debit_cents &&
      l.creditCents === row.credit_cents,
  );
  check(i >= 0 && Object.entries(row).every(([k, v]) => v === null || lineKeys.has(k)));
  source.remaining.splice(i, 1);
  if (row.purpose === 'book_money') {
    check(source.money && !source.movement);
    source.movement = id(row, 'money_movement_id');
  } else check(row.money_movement_id === null);
}

// Source order is sealed by volume-tables. Only reviewed entries and the
// records they reference are retained, even in a million-line journal.
export const bookProofOrder = Object.freeze([
  'crest.book_adjustments',
  'crest_private.audit_events',
  'crest_private.operations',
  'crest.accounts',
  'crest.account_versions',
  'crest.account_mapping_versions',
  'crest.atomic_finance_groups',
  'crest.financial_events',
  'crest.journal_entries',
  'crest.journal_lines',
  'crest.money_movements',
  'crest.external_money_evidence',
  'crest.posted_expenses',
  'crest.owner_contribution_lots',
  'crest.owner_obligations',
]);
export function reviewedBookHistory(business: string) {
  check(uuid(business));
  const audits = new Map<string, Audit>(),
    operations = new Map<string, Source>(),
    events = new Map<string, Source>();
  const references = new Set<string>(),
    groups = new Map<string, Source>(),
    entries = new Map<string, Source>();
  const versions = new Map<string, string>(),
    codes = new Map<string, string>(),
    mappings = new Map<string, string>();
  const obligations = new Map<string, Source>(),
    paid = new Map<string, Source>(),
    evidence = new Map<string, Source>();
  const reversals = new Map<string, Source>(),
    prior = new Map<string, Source>(),
    ordered = new Set(bookProofOrder);
  let groupCount = 0,
    eventCount = 0,
    entryCount = 0,
    posted = 0,
    retired = 0,
    moves = 0,
    moneyLines = 0,
    journalLines = 0;
  function source(row: Row) {
    const s = readSource(row, business);
    unique(operations, s.operation, s);
    unique(events, s.event, s);
    if (row.reverses_id) unique(reversals, id(row, 'reverses_id'), s);
    if (['prior_charge', 'prior_relief', 'release', 'depreciation'].includes(s.kind)) unique(prior, s.id, s);
    if (s.paid) unique(paid, s.id, s);
    if (s.funding) unique(obligations, s.event, s);
    if (s.money) moneyLines++;
    for (const line of s.lines) {
      expect(versions, line.accountId + '/' + line.version, line.name);
      expect(codes, line.accountId, line.code);
      if (line.mappingId) expect(mappings, line.mappingId, line.accountId);
    }
  }
  function take(table: string, r: Row) {
    check(r.business_id === business);
    switch (table) {
      case 'crest.book_adjustments':
        source(r);
        break;
      case 'crest_private.audit_events':
        if (r.entity_kind === 'book_adjustments') unique(audits, id(r, 'operation_id'), auditEntry(r));
        break;
      case 'crest_private.operations': {
        if (!r.command_type?.startsWith('finance.books.')) break;
        const op = id(r, 'operation_id'),
          audit = audits.get(op),
          plan = operations.get(op);
        check(audit && !references.has(audit.key));
        references.add(audit.key);
        operation(r, audit, plan);
        audits.delete(op);
        if (plan) posted++;
        else retired++;
        break;
      }
      case 'crest.accounts':
        if (codes.has(r.id!)) {
          check(codes.get(r.id!) === r.code && r.currency === 'USD');
          codes.delete(r.id!);
        }
        break;
      case 'crest.account_versions': {
        const name = r.account_id + '/' + r.version;
        if (versions.has(name)) {
          check(versions.get(name) === r.name && r.active === 'true');
          versions.delete(name);
        }
        break;
      }
      case 'crest.account_mapping_versions':
        if (mappings.has(r.id!)) {
          check(mappings.get(r.id!) === r.account_id);
          mappings.delete(r.id!);
        }
        break;
      case 'crest.atomic_finance_groups': {
        const s = operations.get(r.operation_id!);
        if (!s) break;
        check(
          r.created_by === s.actor &&
            r.recovery_epoch === s.epoch &&
            instant(r.created_at) &&
            s.created <= r.created_at &&
            !s.groupCreated,
        );
        s.groupCreated = r.created_at;
        unique(groups, id(r), s);
        groupCount++;
        break;
      }
      case 'crest.financial_events': {
        const s = groups.get(r.group_id!);
        if (!s) {
          check(!events.has(r.id!) && !reviewedBookTemplates.includes(r.template!));
          break;
        }
        check(
          s.event === r.id &&
            s.template === r.template &&
            s.period === r.period_id &&
            s.generation === r.period_generation &&
            s.timeZone === r.time_zone &&
            instant(r.posted_at) &&
            s.groupCreated! <= r.posted_at &&
            r.event_sequence === '1' &&
            r.template_version === '1' &&
            r.effective_on === s.date &&
            r.zero_effect_reason === null &&
            r.posted_expense_id === (s.paid ? s.id : null) &&
            Object.entries(r).every(
              ([k, v]) =>
                v === null ||
                !k.endsWith('_id') ||
                ['group_id', 'period_id', 'business_id', 'posted_expense_id'].includes(k),
            ),
        );
        eventCount++;
        break;
      }
      case 'crest.journal_entries': {
        const s = events.get(r.event_id!);
        if (!s) break;
        check(!s.entry && r.entry_sequence === '1');
        s.entry = id(r);
        unique(entries, s.entry, s);
        entryCount++;
        break;
      }
      case 'crest.journal_lines': {
        const s = entries.get(r.entry_id!);
        if (!s) {
          check(!r.purpose?.startsWith('book_'));
          break;
        }
        consumeLine(s, r);
        journalLines++;
        break;
      }
      case 'crest.money_movements': {
        const s = events.get(r.event_id!);
        if (!s) break;
        check(
          !s.evidence &&
            s.movement === r.id &&
            s.money?.account === r.account_id &&
            s.money?.amount === r.signed_cents &&
            r.business_transfer_leg_id === null &&
            r.opening_transfer_settlement_id === null &&
            r.money_account_fee_id === null &&
            r.unclassified_money_item_id === null,
        );
        s.evidence = id(r, 'evidence_id');
        unique(evidence, s.evidence, s);
        moves++;
        break;
      }
      case 'crest.external_money_evidence': {
        const s = evidence.get(r.id!);
        if (!s) break;
        check(
          s.money?.proof ===
            digest([
              r.provider_namespace,
              r.external_account_id,
              r.id_namespace,
              r.external_id,
              r.raw_reference,
              r.normalization_rule,
              r.confirmed_on,
              r.signed_cents,
              r.currency,
              r.zero_net_receipt_payment_id,
            ]),
        );
        evidence.delete(r.id!);
        break;
      }
      case 'crest.posted_expenses': {
        const s = paid.get(r.id!);
        if (!s) break;
        check(
          s.evidence === r.evidence_id &&
            s.paid &&
            Object.entries(s.paid).every(([key, value]) => value === r[key]),
        );
        paid.delete(r.id!);
        break;
      }
      case 'crest.owner_contribution_lots':
      case 'crest.owner_obligations': {
        if (!events.has(r.event_id!)) break;
        const s = obligations.get(r.event_id!);
        check(
          s &&
            r.event_id === r.id &&
            s.funding === table &&
            s.actor === r.owner_actor_id &&
            s.cents === r.cents &&
            s.lines[1]?.accountId === r.account_id &&
            Object.entries(r).every(
              ([key, value]) =>
                (!key.startsWith('source_') && key !== 'clearing_decision_id') || value === null,
            ),
        );
        obligations.delete(r.event_id!);
        break;
      }
    }
  }
  return {
    batch(table: string, rows: readonly Row[]) {
      if (ordered.has(table)) for (const row of rows) take(table, row);
    },
    finish() {
      check([versions, codes, mappings, audits, paid, obligations, evidence].every((x) => x.size === 0));
      check(
        moves === moneyLines && [entryCount, groupCount, eventCount, posted].every((n) => n === events.size),
      );
      for (const s of events.values()) check(!s.remaining.length);
      for (const [key, x] of reversals) {
        const before = prior.get(key);
        check(
          before &&
            x.date >= before.date &&
            before.template === x.template &&
            before.cents === x.cents &&
            x.kind === (before.kind.startsWith('prior_') ? 'prior_reversal' : 'recognition_reversal') &&
            original(before) === inverse(x),
        );
      }
      return Object.freeze({ posted, retired, moves, journalLines });
    },
  };
}
