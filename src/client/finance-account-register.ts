import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract';
import { parseFinanceAccountHistoryEvidence } from '../bookkeeping/finance-history-recording';
import type { FinanceHistoryPage } from '../bookkeeping/finance-history-recording';
import {
  parseFinanceAccountHistory,
  parseFinanceAccountPage,
  parseFinanceAccountReceipt,
  parseFinanceAccountReference,
  parseFinanceAccountResolution,
  financeAccountReviewReason,
  requireFinanceAccount as check,
} from '../bookkeeping/finance-account-contract';
import type {
  FinanceAccountDraft,
  FinanceAccountReference,
  FinanceAccountHistory,
} from '../bookkeeping/finance-account-contract';
import { postFinance as post, bindingPattern } from './finance-transport';
import { financeContext } from './finance-context';
import type { FinanceAccountContext } from './finance-context';

export const accountFailures = Object.freeze([
  'RECOVERY_REVIEW_REQUIRED',
  'FINANCE_ACCOUNT_SIGN_IN_REQUIRED',
  'FINANCE_ACCOUNT_SETUP_REQUIRED',
] as const);
const pendingKey = 'crest.finance-account.pending-reference.v1';
type Pending = Readonly<{ businessId: string; binding: string; reference: FinanceAccountReference }>;

// Chart access and save recovery should work independently of the optional
// statement, transfer and reporting workspaces.
export const financeAccountRegister = {
  context: financeContext,
  async list(
    context: FinanceAccountContext,
    afterCode: string | null,
    includeArchived: boolean,
    signal: AbortSignal,
  ) {
    const result = await post('list', { afterCode, includeArchived }, signal, context.binding);
    check(result.status === 200);
    return parseFinanceAccountPage(result.value, context.businessId);
  },
  async history(
    context: FinanceAccountContext,
    accountId: string,
    afterVersion: string,
    signal: AbortSignal,
  ): Promise<FinanceHistoryPage<FinanceAccountHistory>> {
    const result = await post('history', { accountId, afterVersion }, signal, context.binding);
    check(result.status === 200);
    if (context.historyEvidence)
      return parseFinanceAccountHistoryEvidence(result.value, context.businessId, accountId, afterVersion);
    return parseFinanceAccountHistory(result.value, context.businessId, accountId, afterVersion);
  },
  async lookup(context: FinanceAccountContext, reference: FinanceAccountReference, signal: AbortSignal) {
    const result = await post('operation', reference, signal, context.binding);
    check(result.status === 200);
    return parseFinanceAccountResolution(result.value, context.businessId, reference);
  },
  async retire(
    context: FinanceAccountContext,
    reference: FinanceAccountReference,
    reason: string,
    signal: AbortSignal,
  ) {
    check(context.writeState === 'ready' && context.recoveryEpoch && financeAccountReviewReason(reason));
    const { status, value } = await post(
      'retire',
      { reference, reviewEpoch: context.recoveryEpoch, reason },
      signal,
      context.binding,
    );
    if (status === 409 && exact(value, ['error'])) {
      const failure = accountFailures.find((code) => code === value.error);
      check(failure);
      return { state: 'rejected' as const, reason: failure };
    }
    const decision = parseFinanceAccountResolution(value, context.businessId, reference);
    check(
      decision.state !== 'absent' &&
        status === (decision.state === 'conflict' ? 409 : 200) &&
        (decision.state !== 'retired' || decision.receipt.reviewEpoch === context.recoveryEpoch),
    );
    return decision;
  },
  async save(
    context: FinanceAccountContext,
    reference: FinanceAccountReference,
    draft: FinanceAccountDraft,
    signal: AbortSignal,
  ) {
    check(context.writeState === 'ready' && context.recoveryEpoch === reference.recoveryEpoch);
    const { status, value } = await post('save', { reference, draft }, signal, context.binding);
    if (status === 409) {
      if (exact(value, ['error'])) {
        const failure = [...accountFailures, 'FINANCE_CHANNEL_ACCOUNT_PINNED' as const].find(
          (code) => code === value.error,
        );
        check(failure);
        return { state: 'rejected' as const, reason: failure };
      }
      if (
        exact(value, ['state', 'reason']) &&
        value.state === 'conflict' &&
        (value.reason === 'account' || value.reason === 'operation')
      )
        return { state: 'conflict' as const, reason: value.reason };
      if (
        exact(value, ['state', 'reason', 'currentVersion']) &&
        value.state === 'conflict' &&
        value.reason === 'version'
      )
        return { state: 'conflict' as const, reason: 'version' as const };
    }
    check(status === 200);
    return parseFinanceAccountReceipt(value, context.businessId, reference);
  },
};

// Only opaque references cross a page reload. Name, account details, and draft
// remain in memory. An absent lookup does not establish that a write failed.
export function readPendingFinanceAccount(): Pending | null {
  const raw = sessionStorage.getItem(pendingKey);
  if (raw === null) return null;
  check(
    raw.length <= 1500 &&
      (raw.match(/"(?:[^"\\]|\\.)*"|:/g) ?? []).filter((token) => token === ':').length === 7,
  );
  const value: unknown = JSON.parse(raw);
  check(
    exact(value, ['businessId', 'binding', 'reference']) &&
      customerUuid(value.businessId) &&
      typeof value.binding === 'string' &&
      bindingPattern.test(value.binding),
  );
  return {
    businessId: value.businessId,
    binding: value.binding,
    reference: parseFinanceAccountReference(value.reference),
  };
}
export function retainPendingFinanceAccount(
  context: Pick<FinanceAccountContext, 'businessId' | 'binding' | 'recoveryEpoch' | 'writeState'>,
  reference: FinanceAccountReference,
): Pending {
  check(readPendingFinanceAccount() === null);
  const { businessId, binding, recoveryEpoch, writeState } = context;
  check(customerUuid(businessId) && typeof binding === 'string' && bindingPattern.test(binding));
  const checked = parseFinanceAccountReference(reference);
  check(writeState === 'ready' && recoveryEpoch === checked.recoveryEpoch);
  // Validate before storage and explicitly project the four opaque fields.
  // A malformed draft must never be persisted, even if the write is refused.
  const entry = {
    businessId,
    binding,
    reference: {
      operationId: checked.operationId,
      recoveryEpoch: checked.recoveryEpoch,
      accountId: checked.accountId,
      expectedVersion: checked.expectedVersion,
    },
  };
  sessionStorage.setItem(pendingKey, JSON.stringify(entry));
  check(JSON.stringify(readPendingFinanceAccount()) === JSON.stringify(entry));
  return entry;
}
export function clearPendingFinanceAccount(entry: Pending) {
  check(JSON.stringify(readPendingFinanceAccount()) === JSON.stringify(entry));
  sessionStorage.removeItem(pendingKey);
  check(readPendingFinanceAccount() === null);
}
