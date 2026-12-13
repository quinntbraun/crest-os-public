import {unclassified174RecoveryCatalog} from './unclassified174-catalog.ts';
import {currentAccounting175Identity,currentAccounting175SourceProfile} from './current-accounting175-identity.ts';
// Observed on the pinned PostgreSQL17 image after the exact held175 upgrade.
// Recovery admission remains closed until the complete round trip is verified.
export const currentAccounting175RecoveryCatalog=Object.freeze({...unclassified174RecoveryCatalog,sourceSchemaVersion:175 as const,migrationVersion:currentAccounting175Identity.version,migrationName:currentAccounting175Identity.name,migrationSha256:currentAccounting175SourceProfile.migrationSha256,migrationRegistrySha256:currentAccounting175SourceProfile.migrationRegistrySha256,routineCount:2087,routineSha256:'80b21749b0f8d196353f9a367e7e5231de383f78de48e821451e8543368ba2da',schemaObjectCount:20813,schemaSha256:'659e90549aff2adc57998a60dd502d16f06b6da41cc49e2a6b18a8140a007c47',registered:false,normalRecoveryAdmission:false});
