import 'server-only';
import { createHash } from 'node:crypto';
import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { bookHash, bookRecord, shortText } from './reviewed-book-input.ts';
import { parseBookAttempt, type BookAttempt } from './reviewed-book-attempt.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { parseLegacyInput, requireLegacy as check, type LegacyInput } from './legacy-input.ts';
import {
  parseLegacyReview,
  parseLegacyReceipt,
  type LegacyReview,
  type LegacyReceipt,
} from './legacy-review.ts';
import { parseLegacyEntry, parseLegacyPage, parseLegacyQuery, type LegacyOutcome } from './legacy-read.ts';

const keys = ['reviewEpoch', 'intent', 'payload'] as const;
export const legacyRouteFields = {
  'earlier-payments-read': keys,
  'earlier-payments-save': keys,
  'earlier-payments-retire': keys,
} as const;
const readSql = 'SELECT crest_commands.read_legacy183($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::jsonb) AS result';
const saveSql =
  'SELECT crest_commands.save_legacy183($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::uuid,$11::jsonb) AS result';
export const legacyHash = (input: unknown) => createHash('sha256').update(postgresJsonb(input)).digest('hex');
function verifyReview(input: LegacyInput, review: LegacyReview) {
  const { sha256, ...fields } = review;
  check(legacyHash(input) === review.inputSha256 && legacyHash(fields) === sha256);
  return review;
}
// Rebuild the physical PostgreSQL row, including bigint values and the
// original microsecond precision. Never round an amount through Number.
export function legacySource(d: LegacyReceipt) {
  const { input, review: r } = d;
  return {
    id: d.id,
    business_id: d.businessId,
    operation_id: d.operationId,
    created_by: d.actorId,
    created_at: d.recordedAt.replace(/0+Z$/, 'Z').replace(/\.?Z$/, '+00:00'),
    customer_id: r.customerId,
    cutover_id: r.cutoverId,
    root_id: r.rootId ?? d.id,
    part: r.part === null ? null : Number(r.part),
    target_id: r.targetId,
    event_id: d.eventId,
    kind: input.kind,
    effective_on: input.effectiveOn,
    cents: BigInt(input.cents),
    first_cent: BigInt(r.firstCent),
    last_cent: BigInt(r.lastCent),
    request: {
      schemaVersion: 1,
      businessId: d.businessId,
      approvedBy: d.actorId,
      id: d.id,
      mode: 'post',
      input,
      reviewSha256: r.sha256,
    },
    review: r,
  };
}
export function verifyLegacyReceipt(d: LegacyReceipt) {
  verifyReview(d.input, d.review);
  check(legacyHash(legacySource(d)) === d.sourceSha256);
  return d;
}
function checkedOutcome(
  value: unknown,
  attempt: BookAttempt,
  actor: string,
  epoch: string,
  mode: 'lookup' | 'post' | 'retire',
  expected?: { input: LegacyInput; reviewSha256: string },
): LegacyOutcome {
  const { id, operationId, businessId, recoveryEpoch } = attempt;
  const result = (state: LegacyOutcome['state'], eventId: string | null = null) => ({
    state,
    eventId,
    id,
    operationId,
  });
  if (exact(value, ['state', 'reason']) && value.state === 'conflict' && value.reason === 'operation')
    return result('conflict');
  const absent = recoveryEpoch === epoch ? 'absent' : 'restored';
  if (mode === 'lookup' && exact(value, ['state']) && value.state === absent) return result(absent);
  check(exact(value, ['state', 'receipt']) && value.state === 'committed' && bookRecord(value.receipt));
  const d = value.receipt;
  check(
    d.schemaVersion === 1 &&
      d.businessId === businessId &&
      d.actorId === actor &&
      d.id === id &&
      d.operationId === operationId &&
      d.recoveryEpoch === recoveryEpoch,
  );
  if (d.state === 'retired') {
    check(
      mode !== 'post' &&
        exact(d, [
          'schemaVersion',
          'businessId',
          'id',
          'actorId',
          'operationId',
          'state',
          'recoveryEpoch',
          'reviewEpoch',
        ]) &&
        uuid(d.reviewEpoch),
    );
    return result('retired');
  }
  const receipt = verifyLegacyReceipt(parseLegacyReceipt(d, businessId));
  if (mode === 'post')
    check(
      expected &&
        postgresJsonb(receipt.input) === postgresJsonb(expected.input) &&
        receipt.review.sha256 === expected.reviewSha256,
    );
  return result(receipt.state, receipt.eventId);
}
type Query = (sql: string, args: unknown[]) => Promise<unknown>;
export async function dispatchLegacy(
  route: keyof typeof legacyRouteFields,
  query: Query,
  args: unknown[],
  business: string,
  epoch: string,
  request: unknown,
  markSubmitted: () => void,
) {
  check(
    args.length === 8 &&
      args[7] === business &&
      uuid(business) &&
      uuid(epoch) &&
      uuid(args[2]) &&
      exact(request, keys) &&
      request.reviewEpoch === epoch,
  );
  const actor = args[2],
    { intent, payload } = request,
    scope = [...args, epoch];
  const read = (body: object) => query(readSql, [...scope, JSON.stringify(body)]);
  const reading = route === 'earlier-payments-read';
  if (reading && intent === 'list') {
    const q = parseLegacyQuery(payload),
      reply = await read(q);
    if (q.section !== 'entry') return parseLegacyPage(reply, q, business, epoch);
    const page = parseLegacyEntry(reply, q, business, epoch);
    verifyLegacyReceipt(page.receipt);
    if (page.original) verifyLegacyReceipt(page.original);
    return page;
  }
  if (reading && intent === 'preview') {
    const input = parseLegacyInput(payload);
    return verifyReview(
      input,
      parseLegacyReview(await read({ section: 'preview', input }), input, business, epoch, actor),
    );
  }
  check(bookRecord(payload));
  const attempt = parseBookAttempt(payload.attempt);
  check(attempt.businessId === business);
  const { id, operationId, recoveryEpoch } = attempt;
  const save = (body: object) => {
    markSubmitted();
    return query(saveSql, [
      ...scope,
      operationId,
      JSON.stringify({ schemaVersion: 1, businessId: business, approvedBy: actor, id, ...body }),
    ]);
  };
  if (intent === 'recover') {
    if (reading) {
      check(exact(payload, ['attempt']));
      return checkedOutcome(
        await read({ section: 'lookup', id, operationId, recoveryEpoch }),
        attempt,
        actor,
        epoch,
        'lookup',
      );
    }
    check(
      route === 'earlier-payments-retire' &&
        exact(payload, ['attempt', 'reason']) &&
        shortText(payload.reason, 1000),
    );
    return checkedOutcome(
      await save({ mode: 'retire', originalEpoch: recoveryEpoch, reason: payload.reason }),
      attempt,
      actor,
      epoch,
      'retire',
    );
  }
  check(
    intent === 'post' &&
      route === 'earlier-payments-save' &&
      recoveryEpoch === epoch &&
      exact(payload, ['attempt', 'input', 'reviewSha256']) &&
      bookHash(payload.reviewSha256),
  );
  const expected = { input: parseLegacyInput(payload.input), reviewSha256: payload.reviewSha256 };
  return checkedOutcome(await save({ mode: 'post', ...expected }), attempt, actor, epoch, 'post', expected);
}
