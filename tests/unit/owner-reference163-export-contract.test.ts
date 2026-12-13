import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {postedFinanceProfileForSchema,postedFinanceIncludesWorkbook,isPostedFinanceExportProfile} from '../../src/security/posted-finance-owner-export-contract';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory';
import {registeredOwnerReferenceBuild,registeredCurrentFeeOriginalBuild,registeredOwnerFundedFeeBuild} from '../../src/bookkeeping/owner-money-runtime-build';
import {ownerReference163SourceProfile} from '../../src/tooling/owner-reference163-catalog';
it('keeps source163 alias exports distinct from older and unknown future formats',()=>{
 expect(postedFinanceProfileForSchema(163)).toBe('crest.posted-finance-source.v34');expect(postedFinanceProfileForSchema(162)).toBe('crest.posted-finance-source.v33');expect(isPostedFinanceExportProfile('crest.posted-finance-source.v34')).toBe(true);expect(postedFinanceIncludesWorkbook('crest.posted-finance-source.v34')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v034')).toBe(false);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);expect(()=>postedFinanceProfileForSchema(168)).toThrow();
 expect(currentBusinessBindingMatches('crest.current-business-rows.v20',163)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v20',162)).toBe(false);expect(currentBusinessBindingMatches('crest.current-business-rows.v19',163)).toBe(false);
});
it('requires the exact registered163 build before admitting normal reference workflows',()=>{
 expect(registeredOwnerReferenceBuild(null)).toBe(false);expect(registeredOwnerReferenceBuild({sourceSchemaVersion:163,migrationRegistrySha256:ownerReference163SourceProfile.migrationRegistrySha256})).toBe(true);expect(registeredOwnerReferenceBuild({sourceSchemaVersion:162,migrationRegistrySha256:ownerReference163SourceProfile.migrationRegistrySha256})).toBe(false);expect(registeredOwnerReferenceBuild({sourceSchemaVersion:163,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);
});
it('retains current fee originals and owner-funded fee entry only for the exact163 identity',()=>{
 const current={sourceSchemaVersion:163,migrationRegistrySha256:ownerReference163SourceProfile.migrationRegistrySha256};expect(registeredCurrentFeeOriginalBuild(current)).toBe(true);expect(registeredOwnerFundedFeeBuild(current)).toBe(true);
 for(const changed of [{...current,sourceSchemaVersion:164},{...current,migrationRegistrySha256:'0'.repeat(64)}]){expect(registeredCurrentFeeOriginalBuild(changed)).toBe(false);expect(registeredOwnerFundedFeeBuild(changed)).toBe(false);}
});
