import { reviewedBooks181History } from './reviewed-books181-identity.ts';

export const physicalMoney182Identity = Object.freeze({
  version: '20270604185800',
  name: 'physical_money',
});
type Migration = Readonly<{ version: string; name: string }>;
export function physicalMoney182History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 182 &&
    reviewedBooks181History(rows.slice(0, 181)) &&
    rows[181]?.version === physicalMoney182Identity.version &&
    rows[181]?.name === physicalMoney182Identity.name
  );
}

export const physicalMoney182SourceProfile = Object.freeze({
  sourceSchemaVersion: 182 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: 'aa804fda2af32bfddaa8fa2bea63c57530d0922b656ee7add5fbb07ab73b8c67',
  migrationRegistrySha256: 'c7ba19ee8b5151980c4d56a3a26e156e52df412be50f96be5ff335521380de20',
});
