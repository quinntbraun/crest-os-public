import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract';
import { financeAccountReviewReason } from '../bookkeeping/finance-account-contract';
import {
  bookHash,
  parseBookInput,
  requireBook as check,
  type BookInput,
} from '../bookkeeping/reviewed-book-input';
import {
  parseBookPage,
  parseBookQuery,
  parseBookReview,
  type BookQuery,
  type BookSection,
} from '../bookkeeping/reviewed-book-read';
import { parseBookAttempt, parseBookResult, type BookAttempt } from '../bookkeeping/reviewed-book-attempt';
import { isBookRefusal } from '../bookkeeping/reviewed-book-messages';
import type { Proof } from './authentication';
import type { FinanceAccountContext } from './finance-accounts';

export class BookRefusal extends Error {}
type Post = (
  route: string,
  body: object,
  signal: AbortSignal,
  binding?: string,
  proof?: Proof,
) => Promise<{ status: number; value: unknown }>;
function scope(context: FinanceAccountContext) {
  check(
    context.reviewedBooks &&
      context.writeState === 'ready' &&
      customerUuid(context.businessId) &&
      customerUuid(context.recoveryEpoch),
  );
  return { business: context.businessId, epoch: context.recoveryEpoch };
}
export function createReviewedBooksApi(post: Post) {
  async function request(
    context: FinanceAccountContext,
    signal: AbortSignal,
    action: 'read' | 'save' | 'retire',
    intent: string,
    payload: object,
    proof?: Proof,
  ) {
    const { epoch } = scope(context);
    const { status, value } = await post(
      'reviewed-books-' + action,
      { reviewEpoch: epoch, intent, payload },
      signal,
      context.binding,
      proof,
    );
    check(!signal.aborted);
    if (status === 409 && exact(value, ['error']) && isBookRefusal(value.error))
      throw new BookRefusal(value.error);
    check(
      status === 200 ||
        (status === 409 && exact(value, ['state', 'operationId', 'eventId']) && value.state === 'conflict'),
    );
    return value;
  }
  return {
    async bookPage<S extends BookSection>(
      context: FinanceAccountContext,
      input: BookQuery & { section: S },
      signal: AbortSignal,
      proof?: Proof,
    ) {
      const { business, epoch } = scope(context);
      return parseBookPage(
        await request(context, signal, 'read', 'list', parseBookQuery(input), proof),
        input,
        business,
        epoch,
      );
    },
    async previewBook(context: FinanceAccountContext, draft: unknown, signal: AbortSignal) {
      const { business, epoch } = scope(context),
        input = parseBookInput(draft);
      const review = parseBookReview(
        await request(context, signal, 'read', 'preview', input),
        input,
        business,
        epoch,
      );
      return { input, review };
    },
    async postBook(
      context: FinanceAccountContext,
      reference: BookAttempt,
      input: BookInput,
      reviewSha256: string,
      signal: AbortSignal,
    ) {
      const { business, epoch } = scope(context),
        attempt = parseBookAttempt(reference);
      check(attempt.businessId === business && attempt.recoveryEpoch === epoch && bookHash(reviewSha256));
      const result = parseBookResult(
        await request(context, signal, 'save', 'post', {
          attempt,
          input: parseBookInput(input),
          reviewSha256,
        }),
        attempt,
      );
      check(result.state === 'posted' || result.state === 'conflict');
      return result;
    },
    async recoverBook(
      context: FinanceAccountContext,
      reference: BookAttempt,
      signal: AbortSignal,
      reason?: string,
    ) {
      const { business } = scope(context),
        attempt = parseBookAttempt(reference);
      check(attempt.businessId === business && (reason === undefined || financeAccountReviewReason(reason)));
      const result = parseBookResult(
        await request(
          context,
          signal,
          reason === undefined ? 'read' : 'retire',
          'recover',
          reason === undefined ? { attempt } : { attempt, reason },
        ),
        attempt,
      );
      check(
        reason === undefined ||
          result.state === 'retired' ||
          result.state === 'posted' ||
          result.state === 'conflict',
      );
      return result;
    },
  };
}
