import { createPendingFinanceOperation } from './pending-finance-reference';
import { postFinance as post } from './finance-transport';
import { accountFailures as knownFailure } from './finance-account-register';
import { financeContext, type FinanceAccountContext } from './finance-context';
import { exactCustomerObject as exact } from '../customer/customer-contract';
import {
  financeAccountReviewReason,
  requireFinanceAccount as check,
} from '../bookkeeping/finance-account-contract';
import {
  expenseCategoryMappingPurpose,
  parseExpenseCategoryMappingAccounts,
  parseFinanceMappingAt,
  parseFinanceMappingEditor,
  parseFinanceMappingHistory,
  parseFinanceMappingHistoryEvidence,
  parseFinanceMappingOperation,
  parseFinanceMappingReference,
} from '../bookkeeping/finance-mapping-contract';
import type {
  ExpenseCategoryMappingPurpose,
  FinanceMappingApproval,
  FinanceMappingPurpose,
  FinanceMappingReference,
  FixedFinanceMappingPurpose,
  FinanceMappingHistoryData,
} from '../bookkeeping/finance-mapping-contract';
import type { Proof } from './authentication';

const mappingPendingKey = 'crest.finance-mapping.pending-reference.v1';
const mappingFailure = [
  ...knownFailure,
  'FINANCE_MAPPING_VERSION_CONFLICT',
  'FINANCE_MAPPING_EFFECTIVE_ORDER_REQUIRED',
  'FINANCE_MAPPING_ACCOUNT_REQUIRED',
  'FINANCE_MAPPING_CLOSURE_REQUIRED',
] as const;

export const mappingClient = {
  context: financeContext,
  async mappingAt(
    context: FinanceAccountContext,
    purpose: FinanceMappingPurpose,
    date: string,
    signal: AbortSignal,
    proof?: Proof,
  ) {
    check(context.fixedMappings && (!expenseCategoryMappingPurpose(purpose) || context.categoryMappings));
    const { status, value } = await post('mapping-at', { purpose, date }, signal, context.binding, proof);
    check(status === 200);
    return parseFinanceMappingAt(value, purpose, date);
  },
  async mappingHistory(
    context: FinanceAccountContext,
    purpose: FinanceMappingPurpose,
    beforeVersion: string | null,
    signal: AbortSignal,
  ): Promise<FinanceMappingHistoryData> {
    check(context.fixedMappings && (!expenseCategoryMappingPurpose(purpose) || context.categoryMappings));
    const { status, value } = await post(
      'mapping-history',
      { purpose, beforeVersion },
      signal,
      context.binding,
    );
    check(status === 200);
    if (context.mappingHistoryEvidence)
      return parseFinanceMappingHistoryEvidence(value, context.businessId, purpose, beforeVersion);
    return parseFinanceMappingHistory(value, context.businessId, purpose, beforeVersion);
  },
  async mappingEditor(
    context: FinanceAccountContext,
    purpose: FixedFinanceMappingPurpose,
    signal: AbortSignal,
  ) {
    check(context.fixedMappings);
    const { status, value } = await post('mapping-editor', { purpose }, signal, context.binding);
    check(status === 200);
    return parseFinanceMappingEditor(value, context.businessId, purpose);
  },
  async expenseCategoryAccounts(
    context: FinanceAccountContext,
    purpose: ExpenseCategoryMappingPurpose,
    afterCode: string | null,
    signal: AbortSignal,
  ) {
    check(context.fixedMappings && context.categoryMappings);
    const { status, value } = await post(
      'mapping-category-accounts',
      { purpose, afterCode },
      signal,
      context.binding,
    );
    check(status === 200);
    return parseExpenseCategoryMappingAccounts(value, context.businessId, purpose);
  },
  async mappingOperation(
    context: FinanceAccountContext,
    reference: FinanceMappingReference,
    signal: AbortSignal,
  ) {
    check(
      context.fixedMappings &&
        (!expenseCategoryMappingPurpose(reference.purpose) || context.categoryMappings),
    );
    const { status, value } = await post('mapping-operation', reference, signal, context.binding);
    check(status === 200);
    return parseFinanceMappingOperation(value, context.businessId, reference);
  },
  async approveMapping(
    context: FinanceAccountContext,
    reference: FinanceMappingReference,
    approval: FinanceMappingApproval,
    signal: AbortSignal,
  ) {
    check(
      context.fixedMappings &&
        (!expenseCategoryMappingPurpose(reference.purpose) || context.categoryMappings) &&
        context.writeState === 'ready' &&
        context.recoveryEpoch === reference.recoveryEpoch,
    );
    const { status, value } = await post('mapping-approve', { reference, approval }, signal, context.binding);
    if (status === 409 && exact(value, ['error'])) {
      const reason = mappingFailure.find((code) => code === value.error);
      check(reason);
      return { state: 'rejected', reason } as const;
    }
    const result = parseFinanceMappingOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 &&
          result.state === 'committed' &&
          result.receipt.accountId === approval.accountId &&
          result.receipt.effectiveFrom === approval.effectiveFrom &&
          result.receipt.reason === approval.reason),
    );
    return result;
  },
  async retireMappingApproval(
    context: FinanceAccountContext,
    reference: FinanceMappingReference,
    reason: string,
    signal: AbortSignal,
  ) {
    check(
      context.fixedMappings &&
        (!expenseCategoryMappingPurpose(reference.purpose) || context.categoryMappings) &&
        context.writeState === 'ready' &&
        context.recoveryEpoch &&
        financeAccountReviewReason(reason),
    );
    const { status, value } = await post(
      'mapping-retire',
      { reference, reviewEpoch: context.recoveryEpoch, reason },
      signal,
      context.binding,
    );
    if (status === 409 && exact(value, ['error'])) {
      const failure = knownFailure.find((code) => code === value.error);
      check(failure);
      return { state: 'rejected', reason: failure } as const;
    }
    const result = parseFinanceMappingOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 &&
          (result.state === 'committed' ||
            (result.state === 'retired' && result.reviewEpoch === context.recoveryEpoch))),
    );
    return result;
  },
};

// The saved approval body and review reason stay in memory only.
export const {
  read: readPendingFinanceMapping,
  retain: retainPendingFinanceMapping,
  clear: clearPendingFinanceMapping,
} = createPendingFinanceOperation(mappingPendingKey, 1500, parseFinanceMappingReference);
