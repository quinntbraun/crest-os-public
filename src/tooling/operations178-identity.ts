import { ownerOperations177History } from './owner-operations177-identity.ts';

export const operations178Identity = Object.freeze({
  version: '20270602185600',
  name: 'operational_continuity',
});
type Migration = Readonly<{ version: string; name: string }>;
export function operations178History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 178 &&
    ownerOperations177History(rows.slice(0, 177)) &&
    rows[177]?.version === operations178Identity.version &&
    rows[177]?.name === operations178Identity.name
  );
}
export const operations178SourceProfile = Object.freeze({
  sourceSchemaVersion: 178 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '0a5d6f7c77efe0c3b9c44d2ad9e520d9b090904b64192655b04251673bf9735d',
  migrationRegistrySha256: 'f5cd36fd8c6155c81a61cc9c87a9ed4f1dcf9847c95d3ba30af7523c7bc35695',
});
