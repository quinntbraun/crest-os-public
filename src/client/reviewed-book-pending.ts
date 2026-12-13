import { exactCustomerObject as exact } from '../customer/customer-contract';
import { parseBookAttempt, type BookAttempt } from '../bookkeeping/reviewed-book-attempt';

export const bookPendingKey = 'crest.reviewed-books.pending-reference.v1';
export type BookPending = Readonly<{ binding: string; attempt: BookAttempt }>;
type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function pending(value: unknown): BookPending {
  if (
    !exact(value, ['binding', 'attempt']) ||
    typeof value.binding !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(value.binding)
  )
    throw Error('BOOK_PENDING_REVIEW_REQUIRED');
  return Object.freeze({ binding: value.binding, attempt: parseBookAttempt(value.attempt) });
}

// Only opaque references. Exact byte comparisons reject duplicate keys,
// replacements by another workspace and malformed browser storage.
export const earlierPendingKey = 'crest.earlier-payments.pending-reference.v1';
export function earlierPaymentPending(storage: BrowserStorage) {
  return pendingReference(storage, earlierPendingKey);
}
export function bookPending(storage: BrowserStorage) {
  return pendingReference(storage, bookPendingKey);
}
function pendingReference(storage: BrowserStorage, key: string) {
  const refuse = () => {
    throw Error('BOOK_PENDING_REVIEW_REQUIRED');
  };
  function read() {
    try {
      const raw = storage.getItem(key);
      if (raw === null) return null;
      if (raw.length > 2048) return refuse();
      const entry = pending(JSON.parse(raw));
      if (JSON.stringify(entry) !== raw) return refuse();
      return entry;
    } catch {
      return refuse();
    }
  }
  function requireSame(entry: BookPending) {
    if (JSON.stringify(read()) !== JSON.stringify(pending(entry))) refuse();
  }
  return {
    read,
    requireSame,
    write(entry: BookPending) {
      const checked = pending(entry);
      if (read() !== null) refuse();
      storage.setItem(key, JSON.stringify(checked));
      requireSame(checked);
      return checked;
    },
    clear(entry: BookPending) {
      requireSame(entry);
      storage.removeItem(key);
      if (read() !== null) refuse();
    },
  };
}
