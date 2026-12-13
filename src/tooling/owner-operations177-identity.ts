import {resolutionReference176History} from './resolution-reference176-identity.ts';

export const ownerOperations177Identity = Object.freeze({
  version: '20270601185600',
  name: 'owner_operations',
});
export function ownerOperations177History(rows: readonly Readonly<{version:string; name:string}>[] | null | undefined) {
  return Array.isArray(rows) && rows.length === 177 && resolutionReference176History(rows.slice(0, 176)) &&
    rows[176]?.version === ownerOperations177Identity.version && rows[176]?.name === ownerOperations177Identity.name;
}

export const ownerOperations177SourceProfile=Object.freeze({
  sourceSchemaVersion:177 as const,
  candidateRevision:1,
  registered:true,
  migrationSha256:'219f3d946eb5c03f508e6b0744035f42e8d9a9d9eb51d6f5a293aac2ce7e7f66',
  migrationRegistrySha256:'52e97a084cb0356528bce412ccf1fa9ccfe932eee3a986c7bd4231cff7ca2fa2',
});
