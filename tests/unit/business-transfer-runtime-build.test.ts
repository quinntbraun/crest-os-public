import {transit149SourceProfile as transit} from '../../src/tooling/transit149-catalog';
import {openingTransfer148SourceProfile as openingProfile} from '../../src/tooling/opening-transfer148-catalog';
import {registeredOpeningTransferBuild} from '../../src/bookkeeping/business-transfer-runtime-build';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {registeredBusinessTransferBuild} from '../../src/bookkeeping/business-transfer-runtime-build';
import {businessTransfer147SourceProfile as profile} from '../../src/tooling/business-transfer147-catalog';
import {financeRuntimeFeatures,financeRuntimeFeatureNames} from '../../src/bookkeeping/finance-runtime-configuration';
import {registeredPostedOpeningBuild,registeredOpeningCommandBuild} from '../../src/bookkeeping/opening-runtime-build';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
it('requires the exact registered transfer cohort, rather than only a configuration flag',()=>{
 expect(registeredBusinessTransferBuild({sourceSchemaVersion:147,migrationRegistrySha256:profile.migrationRegistrySha256})).toBe(profile.registered);
 const build={sourceSchemaVersion:147,migrationRegistrySha256:profile.migrationRegistrySha256};
 expect(registeredPostedOpeningBuild(build)).toBe(profile.registered);expect(registeredOpeningCommandBuild(build)).toBe(profile.registered);
 expect(recoverySourceProfileMatches(147,profile.migrationRegistrySha256)).toBe(profile.registered);expect(recoveryCanonicalSourceProfile(147,profile.migrationRegistrySha256).registered).toBe(profile.registered);
 expect(recoverySourceProfileMatches(147,'0'.repeat(64))).toBe(false);expect(()=>recoveryCanonicalSourceProfile(147,'0'.repeat(64))).toThrow('RECOVERY_SOURCE_PROFILE_REQUIRED');
 for(const build of[null,undefined,{sourceSchemaVersion:146,migrationRegistrySha256:profile.migrationRegistrySha256},{sourceSchemaVersion:147,migrationRegistrySha256:'0'.repeat(64)}])expect(registeredBusinessTransferBuild(build)).toBe(false);
});
it('requires the actual transfer and count workspace dependencies before enabling their modes',()=>{
 for(const feature of['businessTransfers','periodCloseControls'])expect(()=>financeRuntimeFeatures([feature])).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
 const modes=financeRuntimeFeatures(financeRuntimeFeatureNames);expect(modes.businessTransfers).toBe(true);expect(modes.periodCloseControls).toBe(true);
});

it('binds opening settlement activation to its registered148 build without borrowing147 identity',()=>{const build={sourceSchemaVersion:148,migrationRegistrySha256:openingProfile.migrationRegistrySha256};expect(registeredOpeningTransferBuild(build)).toBe(true);expect(registeredBusinessTransferBuild(build)).toBe(true);expect(registeredPostedOpeningBuild(build)).toBe(true);expect(registeredOpeningCommandBuild(build)).toBe(true);for(const rejected of[null,{sourceSchemaVersion:149,migrationRegistrySha256:openingProfile.migrationRegistrySha256},{sourceSchemaVersion:148,migrationRegistrySha256:profile.migrationRegistrySha256},{sourceSchemaVersion:147,migrationRegistrySha256:openingProfile.migrationRegistrySha256}])expect(registeredOpeningTransferBuild(rejected)).toBe(false);});

it('admits only the registered149 identity for retained transfer and opening commands',()=>{const build={sourceSchemaVersion:149,migrationRegistrySha256:transit.migrationRegistrySha256};for(const check of[registeredOpeningTransferBuild,registeredBusinessTransferBuild,registeredPostedOpeningBuild,registeredOpeningCommandBuild]){expect(check(build)).toBe(true);expect(check({...build,sourceSchemaVersion:150})).toBe(false);expect(check({...build,migrationRegistrySha256:openingProfile.migrationRegistrySha256})).toBe(false);}});
