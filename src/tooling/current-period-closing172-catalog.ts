import {currentPeriodClosing171RecoveryCatalog} from './current-period-closing171-catalog.ts';
import {currentPeriodClosing172Identity,currentPeriodClosing172SourceProfile} from './current-period-closing172-identity.ts';

// Exact upgrade and independent database-restore observations; adoption is still gated.
export const currentPeriodClosing172RecoveryCatalog=Object.freeze({
 ...currentPeriodClosing171RecoveryCatalog,
 sourceSchemaVersion:172 as const,
 migrationVersion:currentPeriodClosing172Identity.version,
 migrationName:currentPeriodClosing172Identity.name,
 migrationSha256:currentPeriodClosing172SourceProfile.migrationSha256,
 migrationRegistrySha256:currentPeriodClosing172SourceProfile.migrationRegistrySha256,
 routineSha256:'88dd89c56f9fcc456fbf1b89ee89c05d0babb89702bec6fbf8e05c6e0fdbad54',
 registered:currentPeriodClosing172SourceProfile.registered,
 normalRecoveryAdmission:currentPeriodClosing172SourceProfile.registered
});
