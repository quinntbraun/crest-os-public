import {
  customerUuid,
  customerDate,
  customerVersion,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { financeAccountReviewReason } from './finance-account-contract.ts';
import { isFinanceCents } from './finance-inclusive-charge.ts';
export type OwnerMoneyKind = 'contribution' | 'obligation' | 'custody';
export const ownerMoneyKinds = Object.freeze(['contribution', 'obligation', 'custody'] as const);
function require(value: unknown): asserts value {
  if (!value) throw Error('OWNER_MONEY_WORKSPACE_REVIEW_REQUIRED');
}
export function parseOwnerMoneyScope(value: unknown) {
  require(
    exact(value, ['actualOn', 'kind', 'afterId']) &&
      (value.actualOn === null || customerDate(value.actualOn)) &&
      ownerMoneyKinds.some((kind) => kind === value.kind) &&
      (value.afterId === null || customerUuid(value.afterId)),
  );
  return Object.freeze({
    actualOn: value.actualOn,
    kind: value.kind as OwnerMoneyKind,
    afterId: value.afterId,
  });
}
function parseDirectory(
  value: unknown,
  businessId: string,
  scope: ReturnType<typeof parseOwnerMoneyScope>,
  actualReturn: boolean,
) {
  require(
    customerUuid(businessId) &&
      exact(value, [
        'schemaVersion',
        'businessId',
        'actualOn',
        'kind',
        'financeSequence',
        'summary',
        'rows',
        'nextCursor',
        'completeBooks',
        'businessOn',
        'timeZone',
      ]) &&
      value.schemaVersion === (actualReturn ? 2 : 1) &&
      value.businessId === businessId &&
      customerDate(value.actualOn) &&
      (scope.actualOn === null ? value.actualOn === value.businessOn : value.actualOn === scope.actualOn) &&
      value.kind === scope.kind &&
      customerVersion(value.financeSequence, true) &&
      value.completeBooks === false &&
      customerDate(value.businessOn) &&
      value.actualOn <= value.businessOn &&
      typeof value.timeZone === 'string' &&
      value.timeZone.length <= 100 &&
      Array.isArray(value.rows) &&
      value.rows.length <= 50 &&
      (value.nextCursor === null || customerUuid(value.nextCursor)),
  );
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value.timeZone });
  } catch {
    throw Error('OWNER_MONEY_WORKSPACE_REVIEW_REQUIRED');
  }
  const summary = value.summary;
  require(
    exact(summary, ['contributionCents', 'owedToOwnerCents', 'businessCustodyCents']) &&
      isFinanceCents(summary.contributionCents) &&
      isFinanceCents(summary.owedToOwnerCents) &&
      isFinanceCents(summary.businessCustodyCents),
  );
  const actualOn = value.actualOn;
  let prior = scope.afterId;
  const rows = value.rows.map((row) => {
    require(
      exact(row, [
        'id',
        'ownerId',
        'accountId',
        'accountCode',
        'accountName',
        'originalCents',
        'availableCents',
        'slices',
        'effectiveOn',
        'eventId',
        'sourceKind',
        'fundingId',
        'correctionId',
        'channelId',
        'openingComponentId',
        ...(actualReturn ? ['actualReturnId'] : []),
      ]) &&
        customerUuid(row.id) &&
        (prior === null || row.id > prior) &&
        customerUuid(row.ownerId) &&
        customerUuid(row.accountId) &&
        customerUuid(row.eventId) &&
        customerDate(row.effectiveOn) &&
        row.effectiveOn <= actualOn &&
        typeof row.accountCode === 'string' &&
        /^[0-9][A-Za-z0-9.-]{0,31}$/.test(row.accountCode) &&
        financeAccountReviewReason(row.accountName) &&
        [...row.accountName].length <= 200 &&
        isFinanceCents(row.originalCents) &&
        row.originalCents !== '0' &&
        isFinanceCents(row.availableCents) &&
        BigInt(row.availableCents) <= BigInt(row.originalCents) &&
        Array.isArray(row.slices) &&
        row.slices.length <= 256,
    );
    prior = row.id;
    for (const field of ['fundingId', 'correctionId', 'channelId', 'openingComponentId'])
      require(row[field] === null || customerUuid(row[field]));
    if (actualReturn) require(row.actualReturnId === null || customerUuid(row.actualReturnId));
    if (actualReturn && row.sourceKind === 'actual_capital_return')
      require(
        scope.kind !== 'obligation' &&
          customerUuid(row.actualReturnId) &&
          row.fundingId === null &&
          row.correctionId === null &&
          row.openingComponentId === null &&
          (scope.kind === 'custody' ? customerUuid(row.channelId) : row.channelId === null),
      );
    else {
      if (actualReturn) require(row.actualReturnId === null);
      if (scope.kind === 'custody')
        require(
          customerUuid(row.channelId) &&
            row.fundingId === null &&
            row.correctionId === null &&
            (row.sourceKind === 'approved_opening'
              ? customerUuid(row.openingComponentId)
              : row.sourceKind === 'customer_receipt' && row.openingComponentId === null),
        );
      else if (
        actualReturn &&
        (row.sourceKind === 'reviewed_book' || row.sourceKind === 'identified_inflow')
      ) {
        require(
          row.channelId === null &&
            row.openingComponentId === null &&
            row.correctionId === null &&
            row.fundingId === null &&
            (row.sourceKind === 'reviewed_book' ? row.id === row.eventId : scope.kind === 'contribution'),
        );
      } else
        require(
          row.channelId === null &&
            (row.sourceKind === 'owner_paid_expense' || (actualReturn && row.sourceKind === 'owner_paid_fee')
              ? customerUuid(row.fundingId) && row.correctionId === null && row.openingComponentId === null
              : row.sourceKind === 'funding_correction'
                ? customerUuid(row.correctionId) && row.fundingId === null && row.openingComponentId === null
                : scope.kind === 'obligation' &&
                  row.sourceKind === 'approved_opening' &&
                  customerUuid(row.openingComponentId) &&
                  row.fundingId === null &&
                  row.correctionId === null),
        );
    }
    const originalCents = row.originalCents;
    let end = 0n,
      total = 0n;
    const slices = row.slices.map((slice) => {
      require(
        exact(slice, ['offsetCents', 'cents']) &&
          isFinanceCents(slice.offsetCents) &&
          isFinanceCents(slice.cents) &&
          slice.cents !== '0',
      );
      const start = BigInt(slice.offsetCents),
        count = BigInt(slice.cents);
      require(start >= end && start + count <= BigInt(originalCents));
      end = start + count;
      total += count;
      return Object.freeze({ offsetCents: slice.offsetCents, cents: slice.cents });
    });
    require(total === BigInt(row.availableCents));
    return Object.freeze({
      ...row,
      ...(actualReturn ? { actualReturnId: row.actualReturnId as string | null } : {}),
      channelId: row.channelId as string | null,
      fundingId: row.fundingId as string | null,
      correctionId: row.correctionId as string | null,
      openingComponentId: row.openingComponentId as string | null,
      id: row.id,
      ownerId: row.ownerId,
      accountId: row.accountId,
      eventId: row.eventId,
      accountCode: row.accountCode,
      accountName: row.accountName,
      effectiveOn: row.effectiveOn,
      sourceKind: row.sourceKind as
        | 'reviewed_book'
        | 'identified_inflow'
        | 'owner_paid_expense'
        | 'owner_paid_fee'
        | 'funding_correction'
        | 'approved_opening'
        | 'customer_receipt'
        | 'actual_capital_return',
      originalCents: row.originalCents,
      availableCents: row.availableCents,
      slices: Object.freeze(slices),
    });
  });
  if (value.nextCursor !== null) require(rows.length === 50 && value.nextCursor === rows.at(-1)!.id);
  return Object.freeze({
    schemaVersion: actualReturn ? (2 as const) : (1 as const),
    businessId,
    actualOn,
    kind: scope.kind,
    financeSequence: value.financeSequence,
    businessOn: value.businessOn,
    timeZone: value.timeZone,
    summary: Object.freeze({
      contributionCents: summary.contributionCents,
      owedToOwnerCents: summary.owedToOwnerCents,
      businessCustodyCents: summary.businessCustodyCents,
    }),
    rows: Object.freeze(rows),
    nextCursor: value.nextCursor,
    completeBooks: false as const,
  });
}

export function parseOwnerMoneyDirectory(
  value: unknown,
  businessId: string,
  scope: ReturnType<typeof parseOwnerMoneyScope>,
) {
  return Object.freeze({ ...parseDirectory(value, businessId, scope, false), schemaVersion: 1 as const });
}
export function parseOwnerActualReturnDirectory(
  value: unknown,
  businessId: string,
  scope: ReturnType<typeof parseOwnerMoneyScope>,
) {
  return Object.freeze({ ...parseDirectory(value, businessId, scope, true), schemaVersion: 2 as const });
}
