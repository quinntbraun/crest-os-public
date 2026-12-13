import {managedBackup169SourceProfile} from './managed-backup169-catalog.ts';
import {currentBusinessExport170Identity,currentBusinessExport170SourceProfile} from './current-business-export170-identity.ts';

// Held catalog evidence from real 169 -> 170 CLI upgrades. No normal recovery,
// registration or production authority is conferred by this candidate profile.
export const currentBusinessExport170RecoveryCatalog=Object.freeze({
 ...managedBackup169SourceProfile,
 sourceSchemaVersion:170,
 migrationVersion:currentBusinessExport170Identity.version,
 migrationName:currentBusinessExport170Identity.name,
 migrationSha256:currentBusinessExport170SourceProfile.migrationSha256,
 migrationRegistrySha256:currentBusinessExport170SourceProfile.migrationRegistrySha256,
 routineCount:1932,
 routineSha256:'cb252d100728a89b54565fbd0b73e81899eea8d2e1fc2a65c3a1d773525d0fe6',
 schemaObjectCount:19895,
 schemaSha256:'9e1e94ba29740f2ae00efab3242f666a93f3fefb2d5774e2726162762cbdea33',
 registered:currentBusinessExport170SourceProfile.registered,
 normalRecoveryAdmission:currentBusinessExport170SourceProfile.registered,
 completeBackup:false
});

// Separate construction evidence never acquires normal recovery admission.
export const currentBusinessExport170HeldRecoveryCatalog=Object.freeze({...currentBusinessExport170RecoveryCatalog,registered:false,normalRecoveryAdmission:false});
