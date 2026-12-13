import {currentPeriodClosing172RecoveryCatalog} from './current-period-closing172-catalog.ts';
import {unclassified173Identity,unclassified173SourceProfile} from './unclassified173-identity.ts';

// Proposed exact catalog observed with the original nineteen-part assembly.
export const unclassified173RecoveryCatalog=Object.freeze({
 ...currentPeriodClosing172RecoveryCatalog,
 sourceSchemaVersion:173 as const,
 migrationVersion:unclassified173Identity.version,
 migrationName:unclassified173Identity.name,
 migrationSha256:unclassified173SourceProfile.migrationSha256,
 migrationRegistrySha256:unclassified173SourceProfile.migrationRegistrySha256,
 sourceCount:252,
 routineCount:2079,
 routineSha256:'a3d9d5f7166a33fb8c27f2c94a36d1c113daba0b122257fcc6d146bd353d3297',
 schemaObjectCount:20803,
 schemaSha256:'423419684a0156627e7c0f686a5ba34fea7c42dc05cae0f5af4064e5bf26a3c7',
 registered:unclassified173SourceProfile.registered,
 normalRecoveryAdmission:unclassified173SourceProfile.registered,
 completeBackup:false
});
