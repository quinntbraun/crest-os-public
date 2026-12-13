import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {ownerFee161SourceProfile as profile} from '../../src/tooling/owner-fee161-catalog.ts';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile.ts';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory.ts';
import {isPostedFinanceExportProfile,postedFinanceProfileForSchema,postedFinanceIncludesWorkbook} from '../../src/security/posted-finance-owner-export-contract.ts';
import {createOwnerFee161FinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
const bytes=(file:string)=>readFileSync(file),hash=(raw:Uint8Array)=>createHash('sha256').update(raw).digest('hex');
it('preserves every160 migration and binds registered161 to the observed catalogs',()=>{
 const raw=bytes('tests/support/registered161-migration-checksums.json'),registry=JSON.parse(raw.toString()),prior=JSON.parse(bytes('tests/support/registered160-migration-checksums.json').toString());
 expect(registry.migrations).toHaveLength(161);expect(registry.migrations.slice(0,160)).toEqual(prior.migrations);expect(hash(raw)).toBe(profile.migrationRegistrySha256);
 for(const migration of registry.migrations)expect(hash(bytes('supabase/migrations/'+migration.file))).toBe(migration.sha256);
 expect(readRecoveryCaptureRegistry(raw).sourceSchemaVersion).toBe(161);const recovered=recoveryCanonicalSourceProfile(161,hash(raw));expect(recovered.routines.sha256).toBe(profile.routineSha256);expect(recovered.schema.sha256).toBe(profile.schemaSha256);expect(recovered.routines.routineCount).toBe(1757);
 expect(recoverySourceProfileMatches(160,hash(raw))).toBe(false);expect(recoverySourceProfileMatches(161,hash(bytes('tests/support/registered160-migration-checksums.json')))).toBe(false);expect(recoverySourceProfileMatches(162,hash(raw))).toBe(false);
});
it('keeps business19 and finance33 bound to161 and refuses mismatched or unknown versions',()=>{
 expect(currentBusinessBindingMatches('crest.current-business-rows.v19',161)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v18',161)).toBe(false);expect(currentBusinessBindingMatches('crest.current-business-rows.v19',160)).toBe(false);
 expect(postedFinanceProfileForSchema(161)).toBe('crest.posted-finance-source.v33');expect(postedFinanceIncludesWorkbook('crest.posted-finance-source.v33')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v33')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v033')).toBe(false);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);expect(()=>postedFinanceProfileForSchema(168)).toThrow();
 const registry=JSON.parse(bytes('tests/support/registered161-migration-checksums.json').toString()),migrationIdentity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),config={businessId:'11111111-1111-4111-8111-111111111111',environment:'test' as const,connectionString:'postgresql://reader:synthetic@127.0.0.1:54329/crest_migrate_0123456789abcdef',migrationIdentity};
 expect(createOwnerFee161FinanceSourceCollector(config)).toBeTypeOf('function');expect(()=>createOwnerFee161FinanceSourceCollector({...config,migrationIdentity:migrationIdentity.slice(0,160)})).toThrow();expect(()=>createOwnerFee161FinanceSourceCollector({...config,migrationIdentity:[...migrationIdentity.slice(0,160),{version:profile.migrationVersion,name:'wrong_source'}]})).toThrow();
});
