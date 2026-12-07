import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
// Exercise the future registered branch without changing the release register.
vi.mock('../../src/tooling/current-accounting175-identity.ts',async original=>{
 const actual=await original<typeof import('../../src/tooling/current-accounting175-identity.ts')>();
 return {...actual,currentAccounting175SourceProfile:{...actual.currentAccounting175SourceProfile,registered:true}};
});
vi.mock('../../src/tooling/current-accounting175-catalog.ts',async original=>{
 const actual=await original<typeof import('../../src/tooling/current-accounting175-catalog.ts')>();
 return {...actual,currentAccounting175RecoveryCatalog:{...actual.currentAccounting175RecoveryCatalog,registered:true,normalRecoveryAdmission:true}};
});
import {currentAccounting175Identity,currentAccounting175SourceProfile as profile} from '../../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';
import {registeredOwnerMoneyBuild} from '../../src/bookkeeping/owner-money-runtime-build.ts';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build.ts';
import {createRegisteredAccounting175BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureRegisteredAccounting175BusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';

const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];
it('admits only the registered175 owner build and exact recovery catalog',()=>{
 const build={sourceSchemaVersion:175,migrationRegistrySha256:profile.migrationRegistrySha256};
 for(const check of [registeredOwnerMoneyBuild,registeredUnclassifiedOutflowRuntimeBuild]){
  expect(check(build)).toBe(true);expect(check({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(check({...build,sourceSchemaVersion:176})).toBe(false);
 }
 expect(recoverySourceProfileMatches(175,profile.migrationRegistrySha256)).toBe(true);
 expect(recoveryCanonicalSourceProfile(175,profile.migrationRegistrySha256)).toMatchObject({registered:true,routines:{sourceSchemaVersion:175,routineCount:2087},schema:{sourceSchemaVersion:175,objectCount:20813}});
 expect(()=>recoveryCanonicalSourceProfile(176,profile.migrationRegistrySha256)).toThrow();
});
it('admits normal collection only with the complete175 history and checks the live database before reading business data',async()=>{
 const config={environment:'test' as const,businessId:'9257d12f-4524-4983-a20c-07cb39f430af',appReleaseId:'a'.repeat(40),connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history};
 expect(typeof createRegisteredAccounting175BusinessSourceCollector(config)).toBe('function');
 expect(()=>createRegisteredAccounting175BusinessSourceCollector({...config,migrationIdentity:history.slice(0,-1)})).toThrow();
 expect(()=>createRegisteredAccounting175BusinessSourceCollector({...config,migrationIdentity:[...history,{version:'20270601185600',name:'unknown'}]})).toThrow();
 const query=vi.fn(async()=>[]);
 await expect(captureRegisteredAccounting175BusinessExportComponents(config.businessId,config.appReleaseId,query,()=>{})).rejects.toMatchObject({stage:'history'});
 expect(query).toHaveBeenCalledTimes(1);expect(query.mock.calls[0]).toEqual(['SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 176',[]]);
});
