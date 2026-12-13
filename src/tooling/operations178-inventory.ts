import { extendOperationalDescriptor, backupRunSource } from '../bookkeeping/operational-source-columns.ts';
import { ownerOperations177RecoveryInventory } from './owner-operations177-inventory.ts';

export const operations178RecoveryInventory = Object.freeze(
  [
    ...ownerOperations177RecoveryInventory.map(extendOperationalDescriptor),
    Object.freeze({ ...backupRunSource, excluded: Object.freeze([] as string[]) }),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
