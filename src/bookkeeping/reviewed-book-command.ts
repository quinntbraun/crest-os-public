import { verifyBookAmounts } from './reviewed-book-amounts.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { financeAccountReviewReason as readable } from './finance-account-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import {
  bookHash,
  bookRecord,
  parseBookInput,
  requireBook as check,
  type BookInput,
} from './reviewed-book-input.ts';
import { parseBookPage, parseBookQuery, parseBookReview } from './reviewed-book-read.ts';
import { bookReceipt, parseBookAttempt } from './reviewed-book-attempt.ts';

const keys = ['reviewEpoch', 'intent', 'payload'] as const;
export const bookRouteFields = {
  'reviewed-books-read': keys,
  'reviewed-books-save': keys,
  'reviewed-books-retire': keys,
} as const;
const readSql = 'SELECT crest_commands.read_book181($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::jsonb) AS result';
const writeSql =
  'SELECT crest_commands.save_book181($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::uuid,$11::jsonb) AS result';
const hash = (x: unknown) => createHash('sha256').update(postgresJsonb(x)).digest('hex');
type Query = (sql: string, args: unknown[]) => Promise<unknown>;

export function verifyBookReview(
  raw: unknown,
  input: BookInput,
  business: string,
  epoch: string,
  actor: string,
) {
  check(
    bookRecord(raw) &&
      raw.actorId === actor &&
      raw.schemaVersion === 1 &&
      uuid(raw.periodId) &&
      raw.businessId === business &&
      raw.recoveryEpoch === epoch,
  );
  const { sha256, ...rest } = raw;
  check(hash(rest) === sha256 && hash(input) === raw.inputSha256);
  const source = bookRecord(raw.source) ? raw.source : null;
  const review = parseBookReview(
    {
      businessId: business,
      recoveryEpoch: epoch,
      businessOn: raw.businessOn,
      timeZone: raw.timeZone,
      generation: raw.generation,
      template: raw.template,
      inputSha256: raw.inputSha256,
      sha256,
      lines: raw.lines,
      sourceLabel: source?.label ?? null,
      moneyLabel: bookRecord(raw.money) ? raw.money.label : null,
      basisCents: source?.basisCents ?? (bookRecord(raw.capital) ? raw.capital.basisCents : null),
      carryingCents: source?.carryingCents ?? null,
      availableCents: source?.availableCents ?? null,
      ledgerCents: source?.ledgerCents ?? null,
      differenceCents: bookRecord(raw.disposal) ? raw.disposal.differenceCents : null,
    },
    input,
    business,
    epoch,
  );
  verifyBookAmounts(input, review.lines, source, review.template);
  const moves = review.lines.filter((l) => l.purpose === 'book_money');
  if (bookRecord(input.detail.money)) {
    check(
      bookRecord(raw.money) &&
        input.detail.money.channelId === raw.money.channelId &&
        moves.length === 1 &&
        moves[0]!.accountId === raw.money.accountId &&
        (BigInt(moves[0]!.debitCents) - BigInt(moves[0]!.creditCents)).toString() === raw.money.signedCents,
    );
  } else check(!moves.length && raw.money == null);
  if (input.costLineId)
    check(
      (input.kind === 'reduce_supplier_bill' && bookRecord(source?.cost) ? source.cost.id : source?.id) ===
        input.costLineId,
    );
  if (input.targetId && !['prior_charge', 'prior_relief', 'reclassify'].includes(input.kind))
    check(source?.id === input.targetId);
  return review;
}
export async function dispatchBook(
  route: keyof typeof bookRouteFields,
  query: Query,
  args: unknown[],
  business: string,
  epoch: string,
  request: unknown,
  markSubmitted: () => void,
) {
  check(
    args.length === 8 &&
      uuid(business) &&
      args[7] === business &&
      uuid(args[2]) &&
      uuid(epoch) &&
      exact(request, keys) &&
      request.reviewEpoch === epoch,
  );
  const actor = args[2],
    { intent, payload } = request,
    scope = [...args, epoch];
  const read = (x: object) => query(readSql, [...scope, JSON.stringify(x)]);
  const reading = route === 'reviewed-books-read';
  if (reading && intent === 'list') {
    const page = parseBookQuery(payload);
    return parseBookPage(await read(page), page, business, epoch);
  }
  if (reading && intent === 'preview') {
    const input = parseBookInput(payload);
    return verifyBookReview(await read({ section: 'preview', input }), input, business, epoch, actor);
  }
  check(bookRecord(payload));
  const attempt = parseBookAttempt(payload.attempt);
  check(attempt.businessId === business);
  const { operationId, id, recoveryEpoch } = attempt;
  const post = async (body: object) => {
    markSubmitted();
    return query(writeSql, [
      ...scope,
      operationId,
      JSON.stringify({ schemaVersion: 1, businessId: business, approvedBy: actor, id, ...body }),
    ]);
  };
  if (intent === 'recover') {
    if (reading) {
      check(exact(payload, ['attempt']));
      return bookReceipt(
        await read({ section: 'lookup', id, operationId, recoveryEpoch }),
        attempt,
        actor,
        epoch,
        'lookup',
      );
    }
    check(
      route === 'reviewed-books-retire' && exact(payload, ['attempt', 'reason']) && readable(payload.reason),
    );
    return bookReceipt(
      await post({ mode: 'retire', originalEpoch: recoveryEpoch, reason: payload.reason }),
      attempt,
      actor,
      epoch,
      'retire',
    );
  }
  check(
    route === 'reviewed-books-save' &&
      intent === 'post' &&
      recoveryEpoch === epoch &&
      exact(payload, ['attempt', 'input', 'reviewSha256']) &&
      bookHash(payload.reviewSha256),
  );
  const input = parseBookInput(payload.input);
  const result = await post({ mode: 'post', input, reviewSha256: payload.reviewSha256 });
  return bookReceipt(result, attempt, actor, epoch, 'post', input);
}
