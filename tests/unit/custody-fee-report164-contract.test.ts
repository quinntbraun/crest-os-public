import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {custodyFeeReport164SourceProfile as profile} from '../../src/tooling/custody-fee-report164-catalog';
import {ownerReference163SourceProfile as previous} from '../../src/tooling/owner-reference163-catalog';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {postedFinanceProfileForSchema} from '../../src/security/posted-finance-owner-export-contract';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory';
import {registeredCustodyReceiptBuild,registeredOwnerReferenceBuild,registeredCurrentFeeOriginalBuild,registeredOwnerFundedFeeBuild} from '../../src/bookkeeping/owner-money-runtime-build';
it('requires the exact164 recovery source and preserves the historical163 pair',async()=>{
 expect(recoverySourceProfileMatches(164,profile.migrationRegistrySha256)).toBe(true);
 expect(recoverySourceProfileMatches(164,previous.migrationRegistrySha256)).toBe(false);
 expect(recoverySourceProfileMatches(163,profile.migrationRegistrySha256)).toBe(false);
 expect(recoverySourceProfileMatches(165,profile.migrationRegistrySha256)).toBe(false);
 expect(recoverySourceProfileMatches(163,previous.migrationRegistrySha256)).toBe(true);
 const canonical=recoveryCanonicalSourceProfile(164,profile.migrationRegistrySha256);expect(canonical.routines.sha256).toBe(profile.routineSha256);expect(canonical.schema.sha256).toBe(profile.schemaSha256);
 const registry=readRecoveryCaptureRegistry(await readFile('tests/support/registered164-migration-checksums.json'));expect(registry.sourceSchemaVersion).toBe(164);expect(registry.migrations).toHaveLength(164);
});
it('keeps the unchanged v20 and finance34 shapes bound to their explicit supported versions',()=>{
 for(const version of [163,164]){expect(postedFinanceProfileForSchema(version)).toBe('crest.posted-finance-source.v34');expect(currentBusinessBindingMatches('crest.current-business-rows.v20',version)).toBe(true);}
 expect(currentBusinessBindingMatches('crest.current-business-rows.v19',164)).toBe(false);expect(currentBusinessBindingMatches('crest.current-business-rows.v20',165)).toBe(false);expect(()=>postedFinanceProfileForSchema(168)).toThrow();
});
it('admits normal reference and fee workflows only with the exact registered164 identity',()=>{
 const current={sourceSchemaVersion:164,migrationRegistrySha256:profile.migrationRegistrySha256};
 for(const admit of [registeredCustodyReceiptBuild,registeredOwnerReferenceBuild,registeredCurrentFeeOriginalBuild,registeredOwnerFundedFeeBuild]){expect(admit(current)).toBe(true);for(const changed of [{...current,sourceSchemaVersion:165},{...current,migrationRegistrySha256:previous.migrationRegistrySha256},{...current,migrationRegistrySha256:'0'.repeat(64)}])expect(admit(changed)).toBe(false);}
 expect(registeredCustodyReceiptBuild({sourceSchemaVersion:163,migrationRegistrySha256:previous.migrationRegistrySha256})).toBe(false);
});
