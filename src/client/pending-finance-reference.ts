import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract';
import type { FinanceAccountContext } from './finance-context';
import { bindingPattern } from './finance-transport';

type Pending = Readonly<{
  businessId: string;
  binding: string;
  reference: Readonly<{ recoveryEpoch: string }>;
}>;

// A recovery slot contains only an operation reference and its opaque location.
// Reads must still work during a pause or after a restore. Only a new attempt
// requires authority to write in the current recovery epoch.
export function createPendingFinanceReferenceStore<Entry extends Pending>(
  key: string,
  maxLength: number,
  decode: (value: unknown) => Entry,
) {
  function parse(raw: string): Entry {
    check(raw.length <= maxLength);
    const entry = decode(JSON.parse(raw));
    // These formats have one flat reference inside a flat envelope. JSON.parse
    // discards duplicate keys, so count the original members outside strings.
    const fields = (raw.match(/"(?:[^"\\]|\\.)*"|:/g) ?? []).filter((token) => token === ':').length;
    check(fields === Object.keys(entry).length + Object.keys(entry.reference).length);
    return entry;
  }

  function read(): Entry | null {
    const raw = sessionStorage.getItem(key);
    return raw === null ? null : parse(raw);
  }

  function retain(context: FinanceAccountContext, entry: Entry): Entry {
    // Validate the very bytes we will write. Never leave an invalid draft in
    // storage, even transiently, or replace an unresolved or unreadable attempt.
    const raw = JSON.stringify(entry);
    const verified = parse(raw);
    check(
      context.writeState === 'ready' &&
        verified.businessId === context.businessId &&
        verified.binding === context.binding &&
        verified.reference.recoveryEpoch === context.recoveryEpoch &&
        JSON.stringify(verified) === raw,
    );
    check(sessionStorage.getItem(key) === null);
    sessionStorage.setItem(key, raw);
    check(sessionStorage.getItem(key) === raw);
    return verified;
  }

  function clear(entry: Entry): void {
    const held = read();
    check(held !== null && JSON.stringify(held) === JSON.stringify(entry));
    sessionStorage.removeItem(key);
    check(sessionStorage.getItem(key) === null);
  }

  return { read, retain, clear };
}

// Approvals and invoice commands do not need a separate location.
export function createPendingFinanceOperation<Reference extends Pending['reference']>(
  key: string,
  maxLength: number,
  parseReference: (value: unknown) => Reference,
) {
  const store = createPendingFinanceReferenceStore(key, maxLength, (value) => {
    check(
      exact(value, ['businessId', 'binding', 'reference']) &&
        customerUuid(value.businessId) &&
        typeof value.binding === 'string' &&
        bindingPattern.test(value.binding),
    );
    return {
      businessId: value.businessId,
      binding: value.binding,
      reference: parseReference(value.reference),
    };
  });
  function retain(context: FinanceAccountContext, reference: Reference) {
    return store.retain(context, { businessId: context.businessId, binding: context.binding, reference });
  }
  return { read: store.read, retain, clear: store.clear };
}

// Posting references with one fixed destination share the same envelope.
// Receipts, collections and opening funds have separate location rules.
export function createLocatedFinanceOperation<
  Field extends 'customerId' | 'invoiceId' | 'expenseId',
  Reference extends Pending['reference'],
>(key: string, maxLength: number, field: Field, parseReference: (value: unknown) => Reference) {
  function location(id: unknown) {
    check(customerUuid(id));
    return { [field]: id } as Record<Field, string>;
  }

  const store = createPendingFinanceReferenceStore(key, maxLength, (value) => {
    check(
      exact(value, ['businessId', 'binding', field, 'reference']) &&
        customerUuid(value.businessId) &&
        typeof value.binding === 'string' &&
        bindingPattern.test(value.binding),
    );
    return {
      businessId: value.businessId,
      binding: value.binding,
      ...location(value[field]),
      reference: parseReference(value.reference),
    };
  });

  function retain(context: FinanceAccountContext, id: string, reference: Reference) {
    return store.retain(context, {
      businessId: context.businessId,
      binding: context.binding,
      ...location(id),
      reference: parseReference(reference),
    });
  }
  return { read: store.read, retain, clear: store.clear };
}
