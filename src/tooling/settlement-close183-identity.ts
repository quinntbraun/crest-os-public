import { physicalMoney182History } from './physical-money182-identity.ts';

export const settlementClose183Identity = Object.freeze({
  version: '20270604185900',
  name: 'settlement_close',
});
type Migration = Readonly<{ version: string; name: string }>;
export function settlementClose183History(rows: readonly Migration[] | null | undefined) {
  return (
    Array.isArray(rows) &&
    rows.length === 183 &&
    physicalMoney182History(rows.slice(0, 182)) &&
    rows[182]?.version === settlementClose183Identity.version &&
    rows[182]?.name === settlementClose183Identity.name
  );
}

export const settlementClose183SourceProfile = Object.freeze({
  sourceSchemaVersion: 183 as const,
  candidateRevision: 1,
  registered: true,
  migrationSha256: '691a8a5e62c3cce352fcf0f5f567a2bd79df3cab46d073a1ee5ceb7b0bb048f5',
  migrationRegistrySha256: '75954ec24017090f01b533aae0950884e269ceaf1342c2bfab11e0e053236a13',
});
