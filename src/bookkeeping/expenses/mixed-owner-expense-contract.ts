import { customerUuid, exactCustomerObject as exact } from '../../customer/customer-contract.ts';
import { requireFinanceAccount as check } from '../finance-account-contract.ts';
import { parseOwnerPersonalFundingFields as personalFields } from '../owner-personal-funding-contract.ts';
import { isFinanceCents } from '../finance-inclusive-charge.ts';
import { parseCustodyExpenseSlices } from './owner-custody-expense-contract.ts';
import {
  parseMixedOwnerExpenseCore,
  parseSameDayExpenseInput,
  parseSameDayExpenseReference,
  parseSameDayExpenseResult,
} from './same-day-expense-contract.ts';

export function parseMixedOwnerExpenseInput(value: unknown) {
  check(
    exact(value, ['expense', 'selectedSlices', 'personalFunding']) &&
      exact(value.personalFunding, ['kind', 'cents', 'mappingId', 'confirmed', 'evidence', 'reason']),
  );
  const selectedSlices = parseCustodyExpenseSlices(value.selectedSlices, true),
    personalFunding = personalFields(value.personalFunding);
  check(
    selectedSlices.reduce((sum, slice) => sum + BigInt(slice.cents), BigInt(personalFunding.cents)) <=
      9223372036854775807n,
  );
  return { expense: parseSameDayExpenseInput(value.expense), selectedSlices, personalFunding };
}
export function parseMixedOwnerExpenseResult(
  value: unknown,
  businessId: string,
  reference: ReturnType<typeof parseSameDayExpenseReference>,
) {
  check(customerUuid(businessId));
  if (exact(value, ['state']) && value.state === 'absent') return { state: 'absent' as const };
  if (exact(value, ['state', 'reason']) && value.state === 'conflict' && value.reason === 'operation')
    return { state: 'conflict' as const, reason: 'operation' as const };
  if (exact(value, ['state', 'receipt']) && value.state === 'retired') {
    const result = parseSameDayExpenseResult(value, businessId, reference);
    check(result.state === 'retired');
    return result;
  }
  check(
    exact(value, ['state', 'receipt']) &&
      value.state === 'committed' &&
      typeof value.receipt === 'object' &&
      value.receipt !== null &&
      !Array.isArray(value.receipt),
  );
  return Object.freeze({
    state: 'committed' as const,
    receipt: parseMixedOwnerExpenseReceipt(value.receipt, businessId, reference.postedExpenseId),
  });
}

export function parseMixedOwnerExpenseReceipt(
  value: unknown,
  businessId: string,
  expectedPostedExpenseId: string,
) {
  check(customerUuid(businessId) && typeof value === 'object' && value !== null && !Array.isArray(value));
  const { custody, personalFunding, ...core } = value as Record<string, unknown>;
  check(
    exact(custody, ['movementId', 'selectedSlices', 'cents']) &&
      isFinanceCents(custody.cents) &&
      (custody.cents === '0' ? custody.movementId === null : customerUuid(custody.movementId)) &&
      exact(personalFunding, [
        'kind',
        'cents',
        'mappingId',
        'confirmed',
        'evidence',
        'reason',
        'splitId',
        'originId',
        'ownerId',
        'accountId',
      ]) &&
      customerUuid(personalFunding.splitId) &&
      customerUuid(personalFunding.originId) &&
      customerUuid(personalFunding.ownerId) &&
      customerUuid(personalFunding.accountId),
  );
  const funding = personalFields(personalFunding),
    selectedSlices = parseCustodyExpenseSlices(custody.selectedSlices, true),
    receipt = parseMixedOwnerExpenseCore(core, businessId, expectedPostedExpenseId);
  check(
    selectedSlices.reduce((sum, slice) => sum + BigInt(slice.cents), 0n) === BigInt(custody.cents) &&
      BigInt(funding.cents) + BigInt(custody.cents) === BigInt(receipt.grossCents) &&
      personalFunding.accountId !== receipt.moneyAccountId,
  );
  return Object.freeze({
    schemaVersion: 3 as const,
    businessId,
    ...receipt,
    custody: Object.freeze({ movementId: custody.movementId, cents: custody.cents, selectedSlices }),
    personalFunding: Object.freeze({
      ...funding,
      splitId: personalFunding.splitId,
      originId: personalFunding.originId,
      ownerId: personalFunding.ownerId,
      accountId: personalFunding.accountId,
    }),
  });
}
export function mixedOwnerExpenseMatchesInput(
  result: Extract<ReturnType<typeof parseMixedOwnerExpenseResult>, { state: 'committed' }>,
  input: ReturnType<typeof parseMixedOwnerExpenseInput>,
) {
  const r = result.receipt,
    e = input.expense,
    p = r.personalFunding;
  return (
    r.expenseId === e.expenseId &&
    r.expenseRevision === e.expenseRevision &&
    r.incurredOn === e.incurredOn &&
    r.paidOn === e.paidOn &&
    r.mappingId === e.mappingId &&
    r.purchaseTaxTreatment === e.purchaseTaxTreatment &&
    r.purchaseTaxCents === e.purchaseTaxCents &&
    r.receiptId === e.receiptId &&
    r.missingReceiptReason === e.missingReceiptReason &&
    r.unknownVendorReason === e.unknownVendorReason &&
    JSON.stringify(r.custody.selectedSlices) === JSON.stringify(input.selectedSlices) &&
    JSON.stringify({
      kind: p.kind,
      cents: p.cents,
      mappingId: p.mappingId,
      confirmed: p.confirmed,
      evidence: p.evidence,
      reason: p.reason,
    }) === JSON.stringify(input.personalFunding)
  );
}
