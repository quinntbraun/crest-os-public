import { unclassifiedBusinessSourceInventory } from './unclassified-source-columns.ts';
import { ownerSourceExtensions, ownerSourceAdditions } from './owner-source-fields.ts';
export { ownerSourceAdditions, ownerSourceExtensions, clearingSource } from './owner-source-fields.ts';

type Descriptor = Readonly<{ source: string; columns: readonly string[] }>;

export function extendOwnerDescriptor<T extends Descriptor>(item: T) {
  const extension = ownerSourceExtensions[item.source];
  if (!extension) return item;
  return Object.freeze({ ...item, columns: Object.freeze([...item.columns, extension]) });
}

export const ownerBusinessSourceInventory = Object.freeze([
  ...unclassifiedBusinessSourceInventory.map(extendOwnerDescriptor),
  ...ownerSourceAdditions,
]);
