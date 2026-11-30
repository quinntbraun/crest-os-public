import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {postedFinanceProfileForSchema,isPostedFinanceExportProfile,postedFinanceIncludesWorkbook} from '../../src/security/posted-finance-owner-export-contract.ts';
import {createOwnerExternalMatch160FinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {ownerExternalMatch160SourceProfile} from '../../src/tooling/owner-external-match160-catalog.ts';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory.ts';
it('keeps correction-aware exports distinct from159 and unknown future formats',()=>{
 expect(postedFinanceProfileForSchema(160)).toBe('crest.posted-finance-source.v32');expect(postedFinanceProfileForSchema(159)).toBe('crest.posted-finance-source.v31');expect(isPostedFinanceExportProfile('crest.posted-finance-source.v32')).toBe(true);expect(postedFinanceIncludesWorkbook('crest.posted-finance-source.v32')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v032')).toBe(false);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);expect(()=>postedFinanceProfileForSchema(168)).toThrow();
 expect(currentBusinessBindingMatches('crest.current-business-rows.v18',160)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v18',159)).toBe(false);expect(currentBusinessBindingMatches('crest.current-business-rows.v17',160)).toBe(false);
});
it('requires the exact current source cohort before constructing the collector',async()=>{
 const registry=JSON.parse(await readFile('tests/support/registered160-migration-checksums.json','utf8'));expect(registry.migrations).toHaveLength(160);const migrationIdentity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
 const config={businessId:'11111111-1111-4111-8111-111111111111',environment:'test' as const,connectionString:'postgresql://reader:synthetic@127.0.0.1:54329/crest_migrate_0123456789abcdef',migrationIdentity};expect(createOwnerExternalMatch160FinanceSourceCollector(config)).toBeTypeOf('function');expect(()=>createOwnerExternalMatch160FinanceSourceCollector({...config,migrationIdentity:migrationIdentity.slice(0,159)})).toThrow();expect(()=>createOwnerExternalMatch160FinanceSourceCollector({...config,migrationIdentity:[...migrationIdentity.slice(0,159),{version:'20270520185000',name:'wrong_source'}]})).toThrow();
});
it('pins current recovery catalogs and refuses another source registry',()=>{
 const registry=ownerExternalMatch160SourceProfile.migrationRegistrySha256;expect(recoverySourceProfileMatches(160,registry)).toBe(true);expect(recoverySourceProfileMatches(159,registry)).toBe(false);expect(recoverySourceProfileMatches(161,registry)).toBe(false);expect(recoverySourceProfileMatches(160,'0'.repeat(64))).toBe(false);
 const profile=recoveryCanonicalSourceProfile(160,registry);expect(profile.routines.routineCount).toBe(1732);expect(profile.routines.sha256).toBe(ownerExternalMatch160SourceProfile.routineSha256);expect(profile.schema.sha256).toBe(ownerExternalMatch160SourceProfile.schemaSha256);expect(()=>recoveryCanonicalSourceProfile(160,'0'.repeat(64))).toThrow();
});
