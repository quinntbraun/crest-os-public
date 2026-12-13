import 'server-only';
import { closeProof, costProofProfile } from './period-close-proof.ts';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerInstant, customerUuid } from '../customer/customer-contract.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { feeSourceSqlRow } from './fee-source-hashes.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
type Source = CurrentBusinessRows['sources'][number];
type Row = Source['rows'][number];
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSING_COST_HISTORY_REQUIRED');
}
function text(row: Row, key: string) {
  const v = row[key];
  require(typeof v === 'string');
  return v;
}
const json = (row: Row, key: string) => parseRecoveryJson(text(row, key));
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
type Json = Record<string, unknown>;
function object(value: unknown): Json {
  require(value !== null && typeof value === 'object' && !Array.isArray(value));
  return value as Json;
}
function string(row: Json, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
function digest(value: unknown) {
  return createHash('sha256').update(postgresJsonb(value), 'utf8').digest('hex');
}

// Rebuild eligibility independently of the database projection. Later
// receipts, supplier originals and cancellations cannot change an old proof.
function verifiedCondensedCosts(
  costs: Json,
  revisions: Json[],
  posts: Json[],
  receipts: Row[],
  originals: Row[],
  cancellations: Json[],
) {
  const cutover = string(object(costs.approvedCutover), 'cutoverOn');
  require(customerDate(cutover) && cutover === costs.proofFrom && customerDate(costs.throughOn));
  const through = costs.throughOn;
  const inspect = new Set(cancellations.map((row) => row.retainedExpenseId));
  const supplierFiles = new Set(originals.map((r) => text(r, 'file_sha256')));
  const seen = new Map<string, string>();
  const evidence = new Map<string, Json[]>();
  const ordered = receipts.sort(
    (a, b) =>
      compare(text(a, 'receipt_id'), text(b, 'receipt_id')) ||
      (BigInt(text(a, 'revision')) < BigInt(text(b, 'revision')) ? -1 : 1),
  );
  for (const row of ordered) {
    const id = text(row, 'expense_id');
    const value = row.candidate === null ? null : object(json(row, 'candidate'));
    if (value) {
      const hash = string(object(value.source), 'sha256'),
        prior = seen.get(hash);
      if (supplierFiles.has(hash)) inspect.add(id);
      if (prior && prior !== id) {
        inspect.add(prior);
        inspect.add(id);
      }
      seen.set(hash, id);
    }
    const list = evidence.get(id) ?? [];
    list.push({
      receiptVersion: text(row, 'revision'),
      operationId: text(row, 'operation_id'),
      actorId: text(row, 'actor_id'),
      recordedAt: text(row, 'recorded_at'),
      reservation: json(row, 'reservation'),
      candidate: value,
    });
    evidence.set(id, list);
  }
  const byId = new Map(posts.map((p) => [string(p, 'expenseId'), p]));
  require(byId.size === posts.length);
  const condensed = new Set<string>();
  function* fingerprints() {
    // Revisions have already been sorted by root and numeric revision.
    for (let start = 0; start < revisions.length; ) {
      const id = string(revisions[start]!, 'expenseId');
      let i = start + 1;
      while (i < revisions.length && revisions[i]!.expenseId === id) i++;
      const count = i - start;
      const head = revisions[i - 1]!,
        post = byId.get(id);
      start = i;
      if (!post || inspect.has(id) || post.revision !== head.revision || post.revision !== String(count))
        continue;
      const paid = string(post, 'paidOn');
      if (paid < cutover || paid > through) continue;
      const value = object(head.payload);
      require(value.voided === false && value.paidOn === paid && value.amountCents === post.grossCents);
      condensed.add(id);
      const history = revisions.slice(i - count, i);
      yield [id, digest(history), string(post, 'sourceSha256'), digest(evidence.get(id) ?? [])].join(':');
    }
  }
  require(isDeepStrictEqual(costs.postedCostProof, closeProof(costProofProfile, fingerprints())));
  return condensed;
}
// Reproduce registered167 cost-root selection over immutable retained history,
// restricted to operations already committed when this close was recorded.
// This proves recorded cost membership, not missing external purchase coverage.
export function verifyPeriodClosingCostHistory(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'>,
  costs: Record<string, unknown>,
  closedAt: string,
  operations: ReadonlyMap<string, Row>,
) {
  require(
    customerInstant(closedAt) && customerDate(costs.throughOn) && costs.businessId === capture.businessId,
  );
  const throughOn = costs.throughOn;
  const source = (name: string) => {
    const s = capture.sources.find((s) => s.source === name);
    require(s);
    return s;
  };
  function historical(row: Row) {
    const op = operations.get(text(row, 'operation_id'));
    require(
      op &&
        op.business_id === capture.businessId &&
        op.state === 'committed' &&
        customerInstant(op.committed_at),
    );
    return op.committed_at <= closedAt;
  }
  function fingerprint(s: Source, row: Row) {
    const special = s.columns.filter((c) => s.types[c] === 'jsonb' || s.types[c] === 'uuid[]'),
      columns = s.columns.filter((c) => !special.includes(c)),
      types = Object.fromEntries(columns.map((c) => [c, s.types[c]!])),
      plain = Object.fromEntries(columns.map((c) => [c, row[c]!]));
    const typed = feeSourceSqlRow({ ...s, columns, types }, plain);
    for (const c of special) {
      if (row[c] === null) {
        typed[c] = null;
        continue;
      }
      if (s.types[c] === 'jsonb') {
        typed[c] = json(row, c);
        continue;
      }
      const value = text(row, c);
      require(value.startsWith('{') && value.endsWith('}'));
      const ids = value === '{}' ? [] : value.slice(1, -1).split(',');
      require(ids.every(customerUuid));
      typed[c] = ids;
    }
    return createHash('sha256').update(postgresJsonb(typed)).digest('hex');
  }
  const allCancellations = [...operations.values()]
    .filter((op) => op.command_type === 'finance.supplier_draft.cancel' && historical(op))
    .map((op) => object(json(op, 'result')));
  let revisions = 0,
    posts = 0;
  const billRoots = new Set<string>();
  for (const kind of ['expense', 'bill'] as const) {
    const expense = kind === 'expense',
      s = source(expense ? 'crest.expense_revisions' : 'crest.supplier_bill_draft_revisions'),
      p = source(expense ? 'crest.posted_expenses' : 'crest.supplier_payables'),
      key = expense ? 'expense_id' : 'bill_id',
      date = expense ? 'paidOn' : 'incurredOn';
    const facts = s.rows.filter(historical),
      factIds = new Set(facts.map((r) => text(r, key))),
      posted = p.rows.filter((r) => typeof r[key] === 'string' && factIds.has(r[key])).filter(historical),
      roots = new Set<string>();
    for (const row of facts) {
      const payload = json(row, 'payload');
      require(payload && typeof payload === 'object' && !Array.isArray(payload));
      const on = (payload as Record<string, unknown>)[date];
      require(customerDate(on));
      if (on <= throughOn) roots.add(text(row, key));
    }
    for (const row of posted) {
      const on = expense ? row.incurred_on : (json(row, 'review') as Record<string, unknown>).incurredOn;
      require(customerDate(on));
      if (on <= throughOn) roots.add(text(row, key));
    }
    if (!expense) for (const id of roots) billRoots.add(id);
    const expectedRevisions = facts
      .filter((r) => roots.has(text(r, key)))
      .sort(
        (a, b) =>
          compare(text(a, key), text(b, key)) ||
          (BigInt(text(a, 'revision')) < BigInt(text(b, 'revision')) ? -1 : 1),
      )
      .map((r) => ({
        businessId: capture.businessId,
        [expense ? 'expenseId' : 'billId']: text(r, key),
        revision: text(r, 'revision'),
        operationId: text(r, 'operation_id'),
        actorId: text(r, 'actor_id'),
        recordedAt: text(r, 'recorded_at'),
        payload: json(r, 'payload'),
      }));
    const expectedPosts = posted
      .filter((r) => roots.has(text(r, key)))
      .sort((a, b) => compare(text(a, 'id'), text(b, 'id')))
      .map((r) => ({
        id: text(r, 'id'),
        [expense ? 'expenseId' : 'billId']: text(r, key),
        revision: text(r, expense ? 'expense_revision' : 'bill_revision'),
        incurredOn: expense
          ? text(r, 'incurred_on')
          : (json(r, 'review') as Record<string, unknown>).incurredOn,
        ...(expense ? { paidOn: text(r, 'paid_on') } : {}),
        grossCents: text(r, 'gross_cents'),
        sourceSha256: fingerprint(p, r),
      }));
    const compacted =
      expense && Object.hasOwn(costs, 'postedCostProof')
        ? verifiedCondensedCosts(
            costs,
            expectedRevisions,
            expectedPosts,
            source('crest.expense_receipt_revisions').rows.filter(historical),
            source('crest.supplier_bill_originals').rows.filter(historical),
            allCancellations,
          )
        : null;
    const retained = (item: Json) => !compacted?.has(string(item, 'expenseId'));
    require(
      isDeepStrictEqual(
        costs[expense ? 'expenseRevisions' : 'billRevisions'],
        compacted ? expectedRevisions.filter(retained) : expectedRevisions,
      ),
    );
    require(
      isDeepStrictEqual(
        costs[expense ? 'postedExpenses' : 'postedBills'],
        compacted ? expectedPosts.filter(retained) : expectedPosts,
      ),
    );
    revisions += expectedRevisions.length;
    posts += expectedPosts.length;
  }
  const cancellations = allCancellations
    .filter((r) => typeof r.billId === 'string' && billRoots.has(r.billId))
    .sort((a, b) => compare(String(a.billId), String(b.billId)));
  require(isDeepStrictEqual(costs.supplierCancellations, cancellations));
  return Object.freeze({
    revisionCount: revisions,
    postedCostCount: posts,
    cancellationCount: cancellations.length,
    retainedCostInventoryMembershipVerified: true as const,
    externalCostCompletenessVerified: false as const,
  });
}
