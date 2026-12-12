import {currentPeriodClosing172RecoveryCatalog} from './current-period-closing172-catalog.ts';
import {currentClosingExport173Identity,currentClosingExport173SourceProfile} from './current-closing-export173-identity.ts';

// Observed from the exact portable core; registration and live admission remain gated.
export const currentClosingExport173RecoveryCatalog=Object.freeze({
 ...currentPeriodClosing172RecoveryCatalog,
 sourceSchemaVersion:173 as const,
 migrationVersion:currentClosingExport173Identity.version,
 migrationName:currentClosingExport173Identity.name,
 migrationSha256:currentClosingExport173SourceProfile.migrationSha256,
 migrationRegistrySha256:currentClosingExport173SourceProfile.migrationRegistrySha256,
 routineCount:1964,
 routineSha256:'5c3d2716d09c17c607aed4509a98bcdee793a8879cef17d733fc9cdaa4278542',
 schemaObjectCount:20008,
 schemaSha256:'c0e93ab3e3e9ab6ff304891195fc05fe4850844b9da88598a4d127372ed74458',
 registered:currentClosingExport173SourceProfile.registered,
 normalRecoveryAdmission:currentClosingExport173SourceProfile.registered
});
