import { checkedReports179History } from './checked-reports179-identity.ts';

export const fieldService180Identity = Object.freeze({
  version: '20270604185600',
  name: 'field_service',
});
type Migration = Readonly<{ version: string; name: string }>;
export function fieldService180History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 180 &&
    checkedReports179History(rows.slice(0, 179)) &&
    rows[179]?.version === fieldService180Identity.version &&
    rows[179]?.name === fieldService180Identity.name
  );
}

export const fieldService180SourceProfile = Object.freeze({
  sourceSchemaVersion: 180 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '9d74081c9ab2cd724f98056d6cef7d1d422d168917b5e363ab2de59a65157050',
  migrationRegistrySha256: '5fd5620a0efe0b5100345a62d06e35cca13792db29db52dcf6e81dae94dda766',
});
