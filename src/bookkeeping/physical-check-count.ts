import { physicalValue as check } from './physical-money-input.ts';
import type { CheckItem, PhysicalRegister, RegisterQuery } from './physical-money-register.ts';
import { customerDate, customerUuid } from '../customer/customer-contract.ts';

// Only return a complete, ordered inventory. The commit independently
// compares the observed checks to the live items, under the finance lock.
export async function heldChecksForCount(
  accountId: string,
  asOf: string,
  read: (query: RegisterQuery) => Promise<PhysicalRegister>,
) {
  check(customerDate(asOf) && customerUuid(accountId));
  const seen = new Set<string>(),
    records: CheckItem[] = [];
  let before: CheckItem | undefined,
    control: string | undefined,
    sum = 0n;
  for (;;) {
    const result = await read({
      view: 'held',
      asOf,
      offset: seen.size,
      search: '',
      customerId: null,
      transferId: null,
    });
    if (control === undefined) control = result.inventoryCents;
    check(
      result.asOf === asOf &&
        result.inventoryCents === control &&
        result.heldCents === control &&
        result.request.offset === seen.size &&
        result.request.view === 'held' &&
        !result.request.search &&
        !result.request.customerId &&
        !result.request.transferId &&
        (!result.hasMore || result.rows.length === 50),
    );
    for (const row of result.rows) {
      check(
        row.status === 'held' &&
          !seen.has(row.id) &&
          (!before ||
            before.receivedOn > row.receivedOn ||
            (before.receivedOn === row.receivedOn && before.id < row.id)),
      );
      seen.add(row.id);
      if (row.accountId === accountId) records.push(row);
      before = row;
      sum += BigInt(row.cents);
    }
    if (records.length > 1000) throw Error('CHECK_COUNT_LIMIT');
    if (!result.hasMore) break;
  }
  check(sum === BigInt(control));
  return Object.freeze(records);
}
