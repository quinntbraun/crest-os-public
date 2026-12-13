import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract';
import { parseLegacyInput, requireLegacy as check, type LegacyInput } from '../bookkeeping/legacy-input';
import {
  parseLegacyEntry,
  parseLegacyPage,
  parseLegacyQuery,
  parseLegacyOutcome,
  type LegacyPageQuery,
  type LegacyEntryQuery,
} from '../bookkeeping/legacy-read';
import { parseLegacyReview } from '../bookkeeping/legacy-review';
import { bookHash, shortText } from '../bookkeeping/reviewed-book-input';
import { parseBookAttempt, type BookAttempt } from '../bookkeeping/reviewed-book-attempt';
import { isBookRefusal, bookRefusals } from '../bookkeeping/reviewed-book-messages';
import { isLegacyRefusal, legacyMessage } from '../bookkeeping/legacy-messages';
import type { Proof } from './authentication';
import type { FinanceAccountContext } from './finance-accounts';
import { postgresJsonb } from '../bookkeeping/postgres-jsonb';

export class EarlierPaymentRefusal extends Error {}
type Post = (
  route: string,
  body: object,
  signal: AbortSignal,
  binding?: string,
  proof?: Proof,
) => Promise<{ status: number; value: unknown }>;
export function createEarlierPaymentsApi(post: Post) {
  function reader(context: FinanceAccountContext) {
    const { businessId: business, recoveryEpoch: epoch } = context;
    check(context.earlierPayments && context.writeState === 'ready' && uuid(business) && uuid(epoch));
    async function request(
      action: 'read' | 'save' | 'retire',
      intent: string,
      payload: object,
      signal: AbortSignal,
      proof?: Proof,
    ) {
      const { status, value } = await post(
        'earlier-payments-' + action,
        { reviewEpoch: epoch, intent, payload },
        signal,
        context.binding,
        proof,
      );
      check(!signal.aborted);
      if (status === 409 && exact(value, ['error'])) {
        if (isLegacyRefusal(value.error)) throw new EarlierPaymentRefusal(legacyMessage(value.error));
        if (isBookRefusal(value.error)) throw new EarlierPaymentRefusal(bookRefusals[value.error]);
      }
      check(
        status === 200 ||
          (status === 409 &&
            exact(value, ['state', 'id', 'eventId', 'operationId']) &&
            value.state === 'conflict'),
      );
      return value;
    }
    return { business, epoch, request };
  }
  return {
    async earlierPayments(
      context: FinanceAccountContext,
      page: LegacyPageQuery,
      signal: AbortSignal,
      proof?: Proof,
    ) {
      const { business, epoch, request } = reader(context),
        q = parseLegacyQuery(page);
      check(q.section !== 'entry');
      return parseLegacyPage(await request('read', 'list', q, signal, proof), q, business, epoch);
    },
    async earlierPayment(context: FinanceAccountContext, page: LegacyEntryQuery, signal: AbortSignal) {
      const { business, epoch, request } = reader(context),
        q = parseLegacyQuery(page);
      check(q.section === 'entry');
      return parseLegacyEntry(await request('read', 'list', q, signal), q, business, epoch);
    },
    async reviewEarlierPayment(context: FinanceAccountContext, value: LegacyInput, signal: AbortSignal) {
      const { business, epoch, request } = reader(context),
        input = parseLegacyInput(value);
      const review = parseLegacyReview(
        await request('read', 'preview', input, signal),
        input,
        business,
        epoch,
      );
      const { sha256, ...fields } = review;
      const hash = async (v: unknown) =>
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(postgresJsonb(v))));
      const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const [source, digest] = await Promise.all([hash(input), hash(fields)]);
      check(!signal.aborted && hex(source) === review.inputSha256 && hex(digest) === sha256);
      return { input, review };
    },
    async saveEarlierPayment(
      context: FinanceAccountContext,
      reference: BookAttempt,
      input: LegacyInput,
      reviewSha256: string,
      signal: AbortSignal,
    ) {
      const { business, epoch, request } = reader(context),
        attempt = parseBookAttempt(reference);
      check(attempt.businessId === business && attempt.recoveryEpoch === epoch && bookHash(reviewSha256));
      const result = parseLegacyOutcome(
        await request('save', 'post', { attempt, input: parseLegacyInput(input), reviewSha256 }, signal),
        attempt,
      );
      check(
        result.state === 'conflict' || result.state === (input.kind === 'register' ? 'registered' : 'posted'),
      );
      return result;
    },
    async recoverEarlierPayment(
      context: FinanceAccountContext,
      reference: BookAttempt,
      signal: AbortSignal,
      reason?: string,
    ) {
      const { business, request } = reader(context),
        attempt = parseBookAttempt(reference);
      check(attempt.businessId === business && (reason === undefined || shortText(reason, 1000)));
      const result = parseLegacyOutcome(
        await request(
          reason === undefined ? 'read' : 'retire',
          'recover',
          reason === undefined ? { attempt } : { attempt, reason },
          signal,
        ),
        attempt,
      );
      check(reason === undefined || (result.state !== 'absent' && result.state !== 'restored'));
      return result;
    },
  };
}
