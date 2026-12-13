import { resolutionReference176RecoveryCatalog } from './resolution-reference176-catalog.ts';
import {
  ownerOperations177Identity,
  ownerOperations177SourceProfile,
} from './owner-operations177-identity.ts';

// Measured from a restricted PostgreSQL 17 snapshot and its pg_restore copy.
// Application identity and backup completeness are independent checks.
export const ownerOperations177RecoveryCatalog = Object.freeze({
  ...resolutionReference176RecoveryCatalog,
  ...ownerOperations177SourceProfile,
  migrationVersion: ownerOperations177Identity.version,
  migrationName: ownerOperations177Identity.name,
  sourceCount: 254,
  routineCount: 2175,
  routineSha256: '5e817e135442647204ed4fb42aa21c719a9b32c4fdfa575969fd949eb9ce6ff2',
  schemaObjectCount: 21249,
  schemaSha256: '894aab42fe0143933ff5aac857af5254db5d9626822c97da470f6f9182d8d8ef',
  normalRecoveryAdmission: ownerOperations177SourceProfile.registered,
  completeBackup: false,
});
