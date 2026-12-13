import { fieldService180RecoveryInventory } from './field-service180-inventory.ts';
import { reviewedBookSources } from '../bookkeeping/book-source-columns.ts';

export const reviewedBooks181RecoveryInventory = Object.freeze(
  [
    ...fieldService180RecoveryInventory,
    ...reviewedBookSources.map((table) =>
      Object.freeze({ ...table, excluded: Object.freeze([] as string[]) }),
    ),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
