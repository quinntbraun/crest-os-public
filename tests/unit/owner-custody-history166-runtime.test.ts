import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ownerCustodyHistory166SourceProfile as profile} from '../../src/tooling/owner-custody-history166-catalog';
import {ownerCustodyInterval165SourceProfile as prior} from '../../src/tooling/owner-custody-interval165-catalog';
import {registeredCustodyHistoryBuild,registeredCustodyIntervalReviewBuild,registeredOwnerMoneyBuild} from '../../src/bookkeeping/owner-money-runtime-build';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory';
it('admits only exact166 history identity while preserving prior165 review authority',()=>{
 const build={sourceSchemaVersion:166,migrationRegistrySha256:profile.migrationRegistrySha256};expect(registeredCustodyHistoryBuild(build)).toBe(true);expect(registeredCustodyIntervalReviewBuild(build)).toBe(true);expect(registeredOwnerMoneyBuild(build)).toBe(true);
 for(const bad of [null,{...build,sourceSchemaVersion:165},{...build,sourceSchemaVersion:167},{...build,migrationRegistrySha256:prior.migrationRegistrySha256}])expect(registeredCustodyHistoryBuild(bad)).toBe(false);
 expect(registeredCustodyIntervalReviewBuild({sourceSchemaVersion:165,migrationRegistrySha256:prior.migrationRegistrySha256})).toBe(true);
});
it('pins166 recovery and preserves the shared vocabulary without admitting a future version',()=>{
 const bytes=readFileSync('tests/support/registered166-migration-checksums.json');expect(createHash('sha256').update(bytes).digest('hex')).toBe(profile.migrationRegistrySha256);const catalogs=recoveryCanonicalSourceProfile(166,profile.migrationRegistrySha256);expect(catalogs.routines.routineCount).toBe(1814);expect(catalogs.routines.sha256).toBe(profile.routineSha256);expect(catalogs.schema.sha256).toBe(prior.schemaSha256);
 expect(recoverySourceProfileMatches(166,profile.migrationRegistrySha256)).toBe(true);expect(recoverySourceProfileMatches(166,prior.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(167,profile.migrationRegistrySha256)).toBe(false);
 expect(currentBusinessBindingMatches('crest.current-business-rows.v21',165)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v21',166)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v21',167)).toBe(false);
});
