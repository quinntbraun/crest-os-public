import { customerUuid, exactCustomerObject as exact } from '../../customer/customer-contract.ts';
import { requireFinanceAccount as check } from '../finance-account-contract.ts';
import { isFinanceCents } from '../finance-inclusive-charge.ts';
import {
  parseCustodySameDayExpenseCore,
  parseSameDayExpenseInput,
  parseSameDayExpenseReference,
  parseSameDayExpenseResult,
} from './same-day-expense-contract.ts';

export function parseCustodyExpenseSlices(value: unknown, allowEmpty = false) {
  check(Array.isArray(value) && value.length >= (allowEmpty ? 0 : 1) && value.length <= 256);
  const slices = value.map((slice) => {
    check(
      exact(slice, ['lotId', 'offsetCents', 'cents']) &&
        customerUuid(slice.lotId) &&
        isFinanceCents(slice.offsetCents) &&
        isFinanceCents(slice.cents) &&
        slice.cents !== '0' &&
        BigInt(slice.offsetCents) + BigInt(slice.cents) <= 9223372036854775807n,
    );
    return Object.freeze({ lotId: slice.lotId, offsetCents: slice.offsetCents, cents: slice.cents });
  });
  // Check adjacent ranges in a sorted copy. The submitted order is part of
  // the operation receipt and must remain identical during recovery.
  const ordered = [...slices].sort((a, b) => {
    if (a.lotId !== b.lotId) return a.lotId < b.lotId ? -1 : 1;
    return (
      a.offsetCents.length - b.offsetCents.length ||
      (a.offsetCents === b.offsetCents ? 0 : a.offsetCents < b.offsetCents ? -1 : 1)
    );
  });
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1]!,
      b = ordered[i]!;
    check(a.lotId !== b.lotId || BigInt(a.offsetCents) + BigInt(a.cents) <= BigInt(b.offsetCents));
  }
  check(slices.reduce((sum, slice) => sum + BigInt(slice.cents), 0n) <= 9223372036854775807n);
  return Object.freeze(slices);
}

export function parseOwnerCustodyExpenseInput(value: unknown) {
  check(exact(value, ['expense', 'selectedSlices']));
  return {
    expense: parseSameDayExpenseInput(value.expense),
    selectedSlices: parseCustodyExpenseSlices(value.selectedSlices),
  };
}

export function parseOwnerCustodyExpenseResult(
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
    receipt: parseOwnerCustodyExpenseReceipt(value.receipt, businessId, reference.postedExpenseId),
  });
}

export function parseOwnerCustodyExpenseReceipt(
  value: unknown,
  businessId: string,
  expectedPostedExpenseId: string,
) {
  check(customerUuid(businessId) && typeof value === 'object' && value !== null && !Array.isArray(value));
  const { custody, ...core } = value as Record<string, unknown>;
  check(
    exact(custody, ['movementId', 'selectedSlices', 'cents']) &&
      customerUuid(custody.movementId) &&
      isFinanceCents(custody.cents) &&
      custody.cents !== '0',
  );
  const selectedSlices = parseCustodyExpenseSlices(custody.selectedSlices),
    receipt = parseCustodySameDayExpenseCore(core, businessId, expectedPostedExpenseId);
  check(
    custody.cents === receipt.grossCents &&
      selectedSlices.reduce((sum, slice) => sum + BigInt(slice.cents), 0n) === BigInt(custody.cents),
  );
  return Object.freeze({
    schemaVersion: 2 as const,
    businessId,
    ...receipt,
    custody: Object.freeze({ movementId: custody.movementId, cents: custody.cents, selectedSlices }),
  });
}

export function custodyExpenseMatchesInput(
  result: Extract<ReturnType<typeof parseOwnerCustodyExpenseResult>, { state: 'committed' }>,
  input: ReturnType<typeof parseOwnerCustodyExpenseInput>,
) {
  const r = result.receipt,
    e = input.expense;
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
    JSON.stringify(r.custody.selectedSlices) === JSON.stringify(input.selectedSlices)
  );
}
