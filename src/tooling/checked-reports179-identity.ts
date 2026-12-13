import { operations178History } from './operations178-identity.ts';

export const checkedReports179Identity = Object.freeze({
  version: '20270603185600',
  name: 'checked_reports',
});
type Migration = Readonly<{ version: string; name: string }>;
export function checkedReports179History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 179 &&
    operations178History(rows.slice(0, 178)) &&
    rows[178]?.version === checkedReports179Identity.version &&
    rows[178]?.name === checkedReports179Identity.name
  );
}

export const checkedReports179SourceProfile = Object.freeze({
  sourceSchemaVersion: 179 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '6e69ae58d98f42d7aeeca0af18aeb07214c2a0250f72911c568dacc20120f58c',
  migrationRegistrySha256: '6c68ae569afc9fbefaa3048bbaf0a781e052d74e24a109a199123cd1d074de01',
});
