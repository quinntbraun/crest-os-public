import { customerUuid, exactCustomerObject as exact } from '../../customer/customer-contract.ts';
import { requireFinanceAccount as check } from '../finance-account-contract.ts';
import {
  parseSameDayExpenseOptions,
  parseSameDayExpenseResult,
  sameDayExpenseRefusals,
  type parseSameDayExpenseReference,
} from './same-day-expense-contract.ts';
import {
  parseOwnerCustodyExpenseInput,
  parseOwnerCustodyExpenseReceipt,
  parseOwnerCustodyExpenseResult,
  custodyExpenseMatchesInput,
} from './owner-custody-expense-contract.ts';
import {
  parseMixedOwnerExpenseInput,
  parseMixedOwnerExpenseReceipt,
  parseMixedOwnerExpenseResult,
  mixedOwnerExpenseMatchesInput,
} from './mixed-owner-expense-contract.ts';

type Reference = ReturnType<typeof parseSameDayExpenseReference>;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Discovery and recovery share the original operation. Never reinterpret a
// missing dedicated movement as a personal payment without its typed receipt.
export function parsePaidExpenseOptions(value: unknown, businessId: string, expenseId: string) {
  if (exact(value, ['state', 'receipt']) && value.state === 'posted' && record(value.receipt)) {
    const { schemaVersion, postedExpenseId } = value.receipt;
    if (schemaVersion === 2 || schemaVersion === 3) {
      check(customerUuid(postedExpenseId));
      const receipt = (schemaVersion === 2 ? parseOwnerCustodyExpenseReceipt : parseMixedOwnerExpenseReceipt)(
        value.receipt,
        businessId,
        postedExpenseId,
      );
      check(receipt.expenseId === expenseId);
      return { state: 'posted' as const, receipt };
    }
  }
  return parseSameDayExpenseOptions(value, businessId, expenseId);
}

export function parsePaidExpenseResult(value: unknown, businessId: string, reference: Reference) {
  if (exact(value, ['state', 'receipt']) && value.state === 'committed' && record(value.receipt)) {
    if (value.receipt.schemaVersion === 2)
      return parseOwnerCustodyExpenseResult(value, businessId, reference);
    if (value.receipt.schemaVersion === 3) return parseMixedOwnerExpenseResult(value, businessId, reference);
  }
  return parseSameDayExpenseResult(value, businessId, reference);
}

export function parseFundedExpense(
  value: unknown,
): ReturnType<typeof parseMixedOwnerExpenseInput> | ReturnType<typeof parseOwnerCustodyExpenseInput> {
  return record(value) && Object.hasOwn(value, 'personalFunding')
    ? parseMixedOwnerExpenseInput(value)
    : parseOwnerCustodyExpenseInput(value);
}

export function verifyFundedExpense(
  value: unknown,
  businessId: string,
  save: ReturnType<typeof parseFundedExpense>,
) {
  const { reference } = save.expense;
  if ('personalFunding' in save) {
    const result = parseMixedOwnerExpenseResult(value, businessId, reference);
    check(
      result.state === 'retired' ||
        result.state === 'conflict' ||
        (result.state === 'committed' && mixedOwnerExpenseMatchesInput(result, save)),
    );
    return result;
  }
  const result = parseOwnerCustodyExpenseResult(value, businessId, reference);
  check(
    result.state === 'retired' ||
      result.state === 'conflict' ||
      (result.state === 'committed' && custodyExpenseMatchesInput(result, save)),
  );
  return result;
}

export const fundingRefusals = [
  'CUSTODY_SELECTED_FUNDING_REQUIRED',
  'CUSTODY_EXACT_FUNDING_REQUIRED',
  'OWNER_PERSONAL_FUNDING_MAPPING_REQUIRED',
  'OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED',
] as const;

export function paidExpenseRefusal(value: unknown, owner: boolean) {
  if (!exact(value, ['error'])) return undefined;
  return (
    sameDayExpenseRefusals.find((code) => code === value.error) ??
    (owner ? fundingRefusals.find((code) => code === value.error) : undefined)
  );
}
