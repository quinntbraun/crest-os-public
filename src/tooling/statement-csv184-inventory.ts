import { settlementClose183RecoveryInventory } from './settlement-close183-inventory.ts';
import { statementCsvSources } from '../bookkeeping/statement-csv-columns.ts';

export const statementCsv184RecoveryInventory = Object.freeze(
  [
    ...settlementClose183RecoveryInventory,
    ...statementCsvSources.map((table) =>
      Object.freeze({ ...table, excluded: Object.freeze([] as string[]) }),
    ),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
