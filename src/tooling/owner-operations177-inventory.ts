import { extendOwnerDescriptor, ownerSourceAdditions } from '../bookkeeping/owner-source-columns.ts';
import { unclassified173RecoveryInventory } from './unclassified173-recovery-inventory.ts';

// Unlike a business export, a validated restore also retains the reviewed
// security and private columns of the entire predecessor instance.
export const ownerOperations177RecoveryInventory = Object.freeze(
  [
    ...unclassified173RecoveryInventory.map(extendOwnerDescriptor),
    ...ownerSourceAdditions.map((item) =>
      Object.freeze({ ...item, excluded: Object.freeze([] as string[]) }),
    ),
  ].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0)),
);
