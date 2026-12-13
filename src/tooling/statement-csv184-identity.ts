import { settlementClose183History } from './settlement-close183-identity.ts';

export const statementCsv184Identity = Object.freeze({
  version: '20270604190000',
  name: 'statement_csv',
});
type Migration = Readonly<{ version: string; name: string }>;
export function statementCsv184History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 184 &&
    settlementClose183History(rows.slice(0, 183)) &&
    rows[183]?.version === statementCsv184Identity.version &&
    rows[183]?.name === statementCsv184Identity.name
  );
}

export const statementCsv184SourceProfile = Object.freeze({
  sourceSchemaVersion: 184 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '427c0ae7c84eaf7e23f1e23cc768b3e249100b17cd1b996b673c2ec40a3fbc8a',
  migrationRegistrySha256: 'c86447a92789fbc026ce62aa9a88b08690ba686fb143d09732b47e097e7f7063',
});
