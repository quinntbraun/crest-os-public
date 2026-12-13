import {currentBusinessExport170RecoveryCatalog} from './current-business-export170-catalog.ts';
import {currentPeriodClosing171Identity,currentPeriodClosing171SourceProfile} from './current-period-closing171-identity.ts';

// Exact observations from the current170 upgrade and independent restore tests.
// The registered source selector deliberately does not admit this held catalog.
export const currentPeriodClosing171RecoveryCatalog=Object.freeze({
 ...currentBusinessExport170RecoveryCatalog,
 sourceSchemaVersion:171 as const,
 // Period closing adds crest.accounting_period_closes. Editions 172 and 173
 // use this inventory until the unclassified-money tables arrive in 174.
 sourceCount:243,
 migrationVersion:currentPeriodClosing171Identity.version,
 migrationName:currentPeriodClosing171Identity.name,
 migrationSha256:currentPeriodClosing171SourceProfile.migrationSha256,
 migrationRegistrySha256:currentPeriodClosing171SourceProfile.migrationRegistrySha256,
 routineCount:1960,
 routineSha256:'7328edbbd622443f12156bab509c6c8e4127ee500d63ea3224581bea1670c86e',
 schemaObjectCount:19998,
 schemaSha256:'a44ad6ea886a04079059ad7c793fb64baba639d1e8fa306a5e7fccaf1ae464a3',
 schemaNormalizationRequired:true as const,
 registered:currentPeriodClosing171SourceProfile.registered,
 normalRecoveryAdmission:currentPeriodClosing171SourceProfile.registered,
 completeBackup:false as const
});
