import { fieldService180History } from './field-service180-identity.ts';

export const reviewedBooks181Identity = Object.freeze({
  version: '20270604185700',
  name: 'reviewed_books',
});
type Migration = Readonly<{ version: string; name: string }>;
export function reviewedBooks181History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 181 &&
    fieldService180History(rows.slice(0, 180)) &&
    rows[180]?.version === reviewedBooks181Identity.version &&
    rows[180]?.name === reviewedBooks181Identity.name
  );
}

export const reviewedBooks181SourceProfile = Object.freeze({
  sourceSchemaVersion: 181 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '035703d5195450fdca1378b21e1c6f29fb163e8382668601f487fdae1f1bb041',
  migrationRegistrySha256: '3d6f21bbc89870d301b53703ab664256825f269fcbb460b7560aec70a3015e6c',
});
