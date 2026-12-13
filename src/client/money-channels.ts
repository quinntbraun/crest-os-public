import { createPendingFinanceOperation } from './pending-finance-reference';
import { postFinance as post } from './finance-transport';
import { accountFailures as knownFailure } from './finance-account-register';
import { financeContext, type FinanceAccountContext } from './finance-context';
import { parseMoneyChannelHistoryEvidence } from '../bookkeeping/finance-history-recording';
import type { FinanceHistoryPage } from '../bookkeeping/finance-history-recording';
import { exactCustomerObject as exact } from '../customer/customer-contract';
import {
  financeAccountReviewReason,
  requireFinanceAccount as check,
} from '../bookkeeping/finance-account-contract';
import {
  moneyChannelReceiptMatches,
  parseMoneyChannelAccounts,
  parseMoneyChannelHistory,
  parseMoneyChannelOperation,
  parseMoneyChannelPage,
  parseMoneyChannelReference,
} from '../bookkeeping/finance-money-channel-contract';
import type {
  MoneyChannelDraft,
  MoneyChannelKind,
  MoneyChannelReference,
  MoneyChannelScope,
} from '../bookkeeping/finance-money-channel-contract';

const channelPendingKey = 'crest.finance-money-channel.pending-reference.v1';
const channelFailure = [
  ...knownFailure,
  'FINANCE_CHANNEL_VERSION_CONFLICT',
  'FINANCE_CHANNEL_EFFECTIVE_ORDER_REQUIRED',
  'FINANCE_CHANNEL_ACCOUNT_REQUIRED',
  'FINANCE_CHANNEL_ACCOUNT_PINNED',
  'FINANCE_CHANNEL_IDENTITY_RETAINED',
] as const;

export const moneyChannelClient = {
  context: financeContext,
  async moneyChannels(context: FinanceAccountContext, afterChannel: string | null, signal: AbortSignal) {
    check(context.moneyChannels);
    const { status, value } = await post('channel-list', { afterChannel }, signal, context.binding);
    check(status === 200);
    return parseMoneyChannelPage(value, context.businessId, afterChannel);
  },
  async moneyChannelHistory(
    context: FinanceAccountContext,
    channelId: string,
    beforeVersion: string | null,
    signal: AbortSignal,
  ): Promise<FinanceHistoryPage<ReturnType<typeof parseMoneyChannelHistory>['rows'][number]>> {
    check(context.moneyChannels);
    const { status, value } = await post(
      'channel-history',
      { channelId, beforeVersion },
      signal,
      context.binding,
    );
    check(status === 200);
    if (context.historyEvidence)
      return parseMoneyChannelHistoryEvidence(value, context.businessId, channelId, beforeVersion);
    return parseMoneyChannelHistory(value, context.businessId, channelId, beforeVersion);
  },
  async moneyChannelAccounts(
    context: FinanceAccountContext,
    kind: MoneyChannelKind,
    ownershipScope: MoneyChannelScope,
    afterCode: string | null,
    signal: AbortSignal,
  ) {
    check(context.moneyChannels);
    const { status, value } = await post(
      'channel-accounts',
      { kind, ownershipScope, afterCode },
      signal,
      context.binding,
    );
    check(status === 200);
    return parseMoneyChannelAccounts(value, context.businessId, kind, ownershipScope);
  },
  async moneyChannelOperation(
    context: FinanceAccountContext,
    reference: MoneyChannelReference,
    signal: AbortSignal,
  ) {
    check(context.moneyChannels);
    const { status, value } = await post('channel-lookup', reference, signal, context.binding);
    check(status === 200);
    return parseMoneyChannelOperation(value, context.businessId, reference);
  },
  async saveMoneyChannel(
    context: FinanceAccountContext,
    reference: MoneyChannelReference,
    draft: MoneyChannelDraft,
    signal: AbortSignal,
  ) {
    check(
      context.moneyChannels &&
        context.writeState === 'ready' &&
        context.recoveryEpoch === reference.recoveryEpoch,
    );
    const { status, value } = await post('channel-save', { reference, draft }, signal, context.binding);
    if (status === 409 && exact(value, ['error'])) {
      const reason = channelFailure.find((code) => code === value.error);
      check(reason);
      return { state: 'rejected', reason } as const;
    }
    const result = parseMoneyChannelOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 && result.state === 'committed' && moneyChannelReceiptMatches(result.receipt, draft)),
    );
    return result;
  },
  async retireMoneyChannelOperation(
    context: FinanceAccountContext,
    reference: MoneyChannelReference,
    reason: string,
    signal: AbortSignal,
  ) {
    check(
      context.moneyChannels &&
        context.writeState === 'ready' &&
        context.recoveryEpoch &&
        financeAccountReviewReason(reason),
    );
    const { status, value } = await post(
      'channel-retire',
      { reference, reviewEpoch: context.recoveryEpoch, reason },
      signal,
      context.binding,
    );
    if (status === 409 && exact(value, ['error'])) {
      const failure = knownFailure.find((code) => code === value.error);
      check(failure);
      return { state: 'rejected', reason: failure } as const;
    }
    const result = parseMoneyChannelOperation(value, context.businessId, reference);
    check(
      (status === 409 && result.state === 'conflict') ||
        (status === 200 &&
          (result.state === 'committed' ||
            (result.state === 'retired' && result.reviewEpoch === context.recoveryEpoch))),
    );
    return result;
  },
};

// Persist an opaque request reference, never an account identifier, label or opening evidence.
export const {
  read: readPendingMoneyChannel,
  retain: retainPendingMoneyChannel,
  clear: clearPendingMoneyChannel,
} = createPendingFinanceOperation(channelPendingKey, 1500, parseMoneyChannelReference);
