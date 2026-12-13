import { createPendingFinanceOperation } from './pending-finance-reference';
import { postFinance as post } from './finance-transport';
import { accountFailures as knownFailure } from './finance-account-register';
import { financeContext, type FinanceAccountContext } from './finance-context';
import { parseFinanceTaxHistoryEvidence } from '../bookkeeping/finance-history-recording';
import type { FinanceHistoryPage } from '../bookkeeping/finance-history-recording';
import { exactCustomerObject as exact } from '../customer/customer-contract';
import {
  financeAccountReviewReason,
  requireFinanceAccount as check,
} from '../bookkeeping/finance-account-contract';
import {
  matchesFinanceTaxApproval,
  parseFinanceTaxHistory,
  parseFinanceTaxOperation,
  parseFinanceTaxPreview,
  parseFinanceTaxReference,
} from '../bookkeeping/finance-tax-contract';
import type {
  FinanceTaxApproval,
  FinanceTaxReference,
  FinanceTaxScope,
} from '../bookkeeping/finance-tax-contract';

const taxPendingKey = 'crest.finance-tax.pending-reference.v1';
const taxFailure = [
  ...knownFailure,
  'FINANCE_TAX_VERSION_CONFLICT',
  'FINANCE_TAX_EFFECTIVE_ORDER_REQUIRED',
] as const;

export const taxProfileClient = {
  context: financeContext,
  async taxHistory(
    context: FinanceAccountContext,
    scope: FinanceTaxScope,
    beforeVersion: string | null,
    signal: AbortSignal,
  ): Promise<FinanceHistoryPage<ReturnType<typeof parseFinanceTaxHistory>['rows'][number]>> {
    check(context.taxProfiles);
    const { status, value } = await post('tax-history', { ...scope, beforeVersion }, signal, context.binding);
    check(status === 200);
    if (context.historyEvidence)
      return parseFinanceTaxHistoryEvidence(value, context.businessId, scope, beforeVersion);
    return parseFinanceTaxHistory(value, context.businessId, scope, beforeVersion);
  },
  async taxPreview(
    context: FinanceAccountContext,
    scope: FinanceTaxScope,
    date: string,
    grossCents: string,
    discountCents: string,
    signal: AbortSignal,
  ) {
    check(context.taxProfiles);
    const { status, value } = await post(
      'tax-preview',
      { ...scope, date, grossCents, discountCents },
      signal,
      context.binding,
    );
    check(status === 200);
    return parseFinanceTaxPreview(value, context.businessId, scope, date, grossCents, discountCents);
  },
  async taxOperation(context: FinanceAccountContext, reference: FinanceTaxReference, signal: AbortSignal) {
    check(context.taxProfiles);
    const { status, value } = await post('tax-operation', reference, signal, context.binding);
    check(status === 200);
    return parseFinanceTaxOperation(value, context.businessId, reference);
  },
  async approveTaxProfile(
    context: FinanceAccountContext,
    reference: FinanceTaxReference,
    approval: FinanceTaxApproval,
    signal: AbortSignal,
  ) {
    check(
      context.taxProfiles &&
        context.writeState === 'ready' &&
        context.recoveryEpoch === reference.recoveryEpoch,
    );
    const { status, value } = await post('tax-approve', { reference, approval }, signal, context.binding);
    if (status === 409 && exact(value, ['error'])) {
      const reason = taxFailure.find((code) => code === value.error);
      check(reason);
      return { state: 'rejected', reason } as const;
    }
    const result = parseFinanceTaxOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 &&
          result.state === 'committed' &&
          matchesFinanceTaxApproval(result.receipt, approval)),
    );
    return result;
  },
  async retireTaxApproval(
    context: FinanceAccountContext,
    reference: FinanceTaxReference,
    reason: string,
    signal: AbortSignal,
  ) {
    check(
      context.taxProfiles &&
        context.writeState === 'ready' &&
        context.recoveryEpoch &&
        financeAccountReviewReason(reason),
    );
    const { status, value } = await post(
      'tax-retire',
      { reference, reviewEpoch: context.recoveryEpoch, reason },
      signal,
      context.binding,
    );
    if (status === 409 && exact(value, ['error'])) {
      const failure = knownFailure.find((code) => code === value.error);
      check(failure);
      return { state: 'rejected', reason: failure } as const;
    }
    const result = parseFinanceTaxOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 &&
          (result.state === 'committed' ||
            (result.state === 'retired' && result.receipt.reviewEpoch === context.recoveryEpoch))),
    );
    return result;
  },
};

// Tax approvals retain only the original operation reference, never the scope or evidence.
export const {
  read: readPendingFinanceTax,
  retain: retainPendingFinanceTax,
  clear: clearPendingFinanceTax,
} = createPendingFinanceOperation(taxPendingKey, 1500, parseFinanceTaxReference);
