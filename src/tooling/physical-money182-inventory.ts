import { reviewedBooks181RecoveryInventory } from './reviewed-books181-inventory.ts';
import { physicalSources } from '../bookkeeping/physical-source-columns.ts';

export const physicalMoney182RecoveryInventory = Object.freeze(
  [
    ...reviewedBooks181RecoveryInventory,
    ...physicalSources.map((table) =>
      Object.freeze({ ...table, excluded: Object.freeze([] as string[]) }),
    ),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
