import { physicalMoney182RecoveryInventory } from './physical-money182-inventory.ts';
import { settlementSources } from '../bookkeeping/settlement-source-columns.ts';

export const settlementClose183RecoveryInventory = Object.freeze(
  [
    ...physicalMoney182RecoveryInventory,
    ...settlementSources.map((table) =>
      Object.freeze({ ...table, excluded: Object.freeze([] as string[]) }),
    ),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
