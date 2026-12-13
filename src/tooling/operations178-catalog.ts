import { ownerOperations177RecoveryCatalog } from './owner-operations177-catalog.ts';
import { operations178Identity, operations178SourceProfile } from './operations178-identity.ts';

export const operations178RecoveryCatalog = Object.freeze({
  ...ownerOperations177RecoveryCatalog,
  ...operations178SourceProfile,
  migrationVersion: operations178Identity.version,
  migrationName: operations178Identity.name,
  sourceCount: 255,
  routineCount: 2183,
  routineSha256: '74368ef46f64b2bc2462219f6400c4f3fb4911ed2be26d11d8f670d273fef57d',
  schemaObjectCount: 21427,
  schemaSha256: '67679036fb5ec81c2310528f518261f1e5ec71b9163dc1459c4e89ed799a34f0',
  normalRecoveryAdmission: operations178SourceProfile.registered,
  completeBackup: false,
});
