import { postFinance as post } from './finance-transport';
import { financeContext, type FinanceAccountContext } from './finance-context';
import {
  parseReviewFilter,
  parseReviewPage,
  parseReviewResult,
  parseReviewSave,
} from '../reports/owner-review';
import type { ReviewFilter, ReviewSave } from '../reports/owner-review';
import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';

export const ownerReviewClient = {
  context: financeContext,
  async readOwnerReview(context: FinanceAccountContext, filter: ReviewFilter, signal: AbortSignal) {
    check(context.ownerActivity);
    const { status, value } = await post('owner-review', parseReviewFilter(filter), signal, context.binding);
    check(status === 200);
    return parseReviewPage(value, context.businessId, filter);
  },
  async saveOwnerReview(context: FinanceAccountContext, input: ReviewSave, signal: AbortSignal) {
    check(
      context.ownerActivity && context.writeState === 'ready' && context.recoveryEpoch === input.reviewEpoch,
    );
    const { status, value } = await post(
      'owner-review-save',
      parseReviewSave(input),
      signal,
      context.binding,
    );
    check(status === 200 || status === 409);
    const result = parseReviewResult(value, context.businessId, input);
    check((result.state === 'committed') === (status === 200));
    return result;
  },
};
