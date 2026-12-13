import { operations178RecoveryInventory } from './operations178-inventory.ts';
import { fieldSources } from '../bookkeeping/field-source-columns.ts';

export const fieldService180RecoveryInventory = Object.freeze(
  [
    ...operations178RecoveryInventory,
    ...fieldSources.map((table) => Object.freeze({ ...table, excluded: Object.freeze([] as string[]) })),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
