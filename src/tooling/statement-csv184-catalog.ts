import { settlementClose183RecoveryCatalog } from './settlement-close183-catalog.ts';
import { statementCsv184Identity, statementCsv184SourceProfile } from './statement-csv184-identity.ts';

export const statementCsv184RecoveryCatalog = Object.freeze({
  ...settlementClose183RecoveryCatalog,
  ...statementCsv184SourceProfile,
  migrationVersion: statementCsv184Identity.version,
  migrationName: statementCsv184Identity.name,
  sourceCount: 268,
  routineCount: 2328,
  routineSha256: '9c499424c80441e765b32580631527c75b0fd5e9c9ebfdbe67171efcd66ec123',
  schemaObjectCount: 22613,
  schemaSha256: '163be35411bca84dfb45109ad43e997aeed822b6419ee0ebab6d72204993aa39',
  normalRecoveryAdmission: statementCsv184SourceProfile.registered,
});
