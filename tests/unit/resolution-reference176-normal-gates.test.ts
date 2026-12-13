import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {resolutionReference176SourceProfile as profile,resolutionReference176Identity} from '../../src/tooling/resolution-reference176-identity.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';
import {currentAccounting175Identity} from '../../src/tooling/current-accounting175-identity.ts';
import {registeredOwnerMoneyBuild} from '../../src/bookkeeping/owner-money-runtime-build.ts';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build.ts';
import {createRegisteredReference176BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureRegisteredReference176BusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
import {formatInstanceSourceExport176} from '../../src/tooling/operator-source-export.ts';
import {sourceExportProfileMatches} from '../../src/security/source-export-profile.ts';
import {assembleResolutionReference176Adoption} from '../../scripts/assemble-resolution-reference176-adoption.mjs';

const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity,resolutionReference176Identity];
const build={sourceSchemaVersion:176,migrationRegistrySha256:profile.migrationRegistrySha256},businessId='9257d12f-4524-4983-a20c-07cb39f430af',release='a'.repeat(40);
it('requires exact registration for owner and normal recovery admission',()=>{
 for(const check of [registeredOwnerMoneyBuild,registeredUnclassifiedOutflowRuntimeBuild]){expect(check(build)).toBe(profile.registered);expect(check({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(check({...build,sourceSchemaVersion:177})).toBe(false);}
 expect(recoverySourceProfileMatches(176,profile.migrationRegistrySha256)).toBe(profile.registered);expect(recoverySourceProfileMatches(177,profile.migrationRegistrySha256)).toBe(false);
 if(!profile.registered)expect(()=>recoveryCanonicalSourceProfile(176,profile.migrationRegistrySha256)).toThrow();expect(()=>formatInstanceSourceExport176({})).toThrow();
});
it('refuses normal business capture before registration and refuses truncated future history',async()=>{
 const config={environment:'test' as const,businessId,appReleaseId:release,connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history};
 if(!profile.registered)expect(()=>createRegisteredReference176BusinessSourceCollector(config)).toThrow();
 expect(()=>createRegisteredReference176BusinessSourceCollector({...config,migrationIdentity:[...history,{version:'20270601185600',name:'unknown'}]})).toThrow();
 const query=vi.fn(async()=>[]);await expect(captureRegisteredReference176BusinessExportComponents(businessId,release,query,()=>{})).rejects.toMatchObject({stage:profile.registered?'history':'input'});expect(query).toHaveBeenCalledTimes(profile.registered?1:0);
});
it('permits only the reviewed current wire profile and refuses future relabeling',()=>{
 expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',176)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',177)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',178)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',179)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',180)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',181)).toBe(true);for(const version of [182,183,184])expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',version)).toBe(true);
 expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',185)).toBe(false);expect(sourceExportProfileMatches('crest.business-source-journal-bundle.v1',176)).toBe(false);
});
it('advances request ownership, both old/current export jobs and bounded report history together',async()=>{
 const result=await assembleResolutionReference176Adoption();expect(result.registered).toBe(false);expect(result.productionActivation).toBe(false);
 expect(result.sql).toContain('CREATE FUNCTION crest_commands.request_current_source_export_v19_for_execution(');expect(result.sql).toContain('ALTER FUNCTION crest_commands.request_current_source_export_v19_for_execution(');expect(result.sql).toContain('OWNER TO crest_command_owner');expect(result.sql).not.toContain('ALTER FUNCTION crest_commands.request_current_source_export_v18_for_execution(');
 expect(result.sql).toContain('149,170,173,175,176)');expect(result.sql).toContain('j.source_schema_version IN(173,175,176)');expect(result.sql).toContain('ORDER BY version LIMIT 177) bounded_history');expect(result.sql).toContain('CREATE OR REPLACE FUNCTION crest_commands.record_financial_report_download_access(');
 expect(result.sql).not.toContain('GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader');
});
