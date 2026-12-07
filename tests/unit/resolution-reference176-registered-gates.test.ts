import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
// Test the future registered branch without activating the held candidate.
vi.mock('../../src/tooling/resolution-reference176-identity.ts',async original=>{const actual=await original<typeof import('../../src/tooling/resolution-reference176-identity.ts')>();return {...actual,resolutionReference176SourceProfile:{...actual.resolutionReference176SourceProfile,registered:true}};});
vi.mock('../../src/tooling/resolution-reference176-catalog.ts',async original=>{const actual=await original<typeof import('../../src/tooling/resolution-reference176-catalog.ts')>();return {...actual,resolutionReference176RecoveryCatalog:{...actual.resolutionReference176RecoveryCatalog,registered:true,normalRecoveryAdmission:true}};});
import {resolutionReference176Identity,resolutionReference176SourceProfile as profile} from '../../src/tooling/resolution-reference176-identity.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';
import {currentAccounting175Identity} from '../../src/tooling/current-accounting175-identity.ts';
import {registeredOwnerMoneyBuild} from '../../src/bookkeeping/owner-money-runtime-build.ts';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build.ts';
import {createRegisteredReference176BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureRegisteredReference176BusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity,resolutionReference176Identity];
it('admits only the exact registered176 build and independently pinned full catalogs',()=>{
 const build={sourceSchemaVersion:176,migrationRegistrySha256:profile.migrationRegistrySha256};for(const check of [registeredOwnerMoneyBuild,registeredUnclassifiedOutflowRuntimeBuild]){expect(check(build)).toBe(true);expect(check({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(check({...build,sourceSchemaVersion:177})).toBe(false);}
 expect(recoverySourceProfileMatches(176,profile.migrationRegistrySha256)).toBe(true);expect(recoveryCanonicalSourceProfile(176,profile.migrationRegistrySha256)).toMatchObject({registered:true,routines:{sourceSchemaVersion:176,routineCount:2098},schema:{sourceSchemaVersion:176,objectCount:20813}});expect(()=>recoveryCanonicalSourceProfile(177,profile.migrationRegistrySha256)).toThrow();
});
it('requires complete176 history and rechecks bounded live history before business capture',async()=>{
 const config={environment:'test' as const,businessId:'9257d12f-4524-4983-a20c-07cb39f430af',appReleaseId:'a'.repeat(40),connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history};
 expect(typeof createRegisteredReference176BusinessSourceCollector(config)).toBe('function');expect(()=>createRegisteredReference176BusinessSourceCollector({...config,migrationIdentity:history.slice(0,-1)})).toThrow();expect(()=>createRegisteredReference176BusinessSourceCollector({...config,migrationIdentity:[...history,{version:'20270601185600',name:'unknown'}]})).toThrow();
 const query=vi.fn(async()=>[]);await expect(captureRegisteredReference176BusinessExportComponents(config.businessId,config.appReleaseId,query,()=>{})).rejects.toMatchObject({stage:'history'});expect(query.mock.calls).toEqual([['SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177',[]]]);
});
