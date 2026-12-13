import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {currentAccounting175Identity,currentAccounting175SourceProfile as profile} from '../../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';
import {currentClosingExport173SourceProfile} from '../../src/tooling/current-closing-export173-identity.ts';
import {registeredOwnerMoneyBuild} from '../../src/bookkeeping/owner-money-runtime-build.ts';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build.ts';
import {unclassifiedOutflowsAvailable} from '../../src/bookkeeping/unclassified-outflow-capability.ts';
import {createRegisteredAccounting175BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureRegisteredAccounting175BusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
import {formatInstanceSourceExport175} from '../../src/tooling/operator-source-export.ts';

const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];
const build={sourceSchemaVersion:175,migrationRegistrySha256:profile.migrationRegistrySha256},businessId='9257d12f-4524-4983-a20c-07cb39f430af',release='a'.repeat(40);
it('prepares exact175 owner capabilities without registering or accepting altered builds',()=>{
 for(const check of [registeredOwnerMoneyBuild,registeredUnclassifiedOutflowRuntimeBuild]){expect(check(build)).toBe(profile.registered);expect(check({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(check({...build,sourceSchemaVersion:176})).toBe(false);}
 expect(registeredOwnerMoneyBuild({sourceSchemaVersion:173,migrationRegistrySha256:currentClosingExport173SourceProfile.migrationRegistrySha256})).toBe(true);
});
it('requires registered175 before normal export work and retains exact live history checks',async()=>{
 const config={environment:'test' as const,businessId,appReleaseId:release,connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history};
 if(profile.registered)expect(typeof createRegisteredAccounting175BusinessSourceCollector(config)).toBe('function');else expect(()=>createRegisteredAccounting175BusinessSourceCollector(config)).toThrow();
 expect(()=>createRegisteredAccounting175BusinessSourceCollector({...config,migrationIdentity:[...history,{version:'20270601185600',name:'unknown'}]})).toThrow();
 const query=vi.fn(async()=>[]);await expect(captureRegisteredAccounting175BusinessExportComponents(businessId,release,query,()=>{})).rejects.toMatchObject({stage:profile.registered?'history':'input'});expect(query).toHaveBeenCalledTimes(profile.registered?1:0);
 expect(()=>formatInstanceSourceExport175({})).toThrow();
});
it('keeps normal recovery closed until exact registration and rejects every unknown pair',()=>{
 expect(recoverySourceProfileMatches(175,profile.migrationRegistrySha256)).toBe(profile.registered);
 expect(recoverySourceProfileMatches(175,'0'.repeat(64))).toBe(false);expect(recoverySourceProfileMatches(176,profile.migrationRegistrySha256)).toBe(false);
 if(profile.registered)expect(recoveryCanonicalSourceProfile(175,profile.migrationRegistrySha256)).toMatchObject({registered:true,routines:{sourceSchemaVersion:175,routineCount:2087},schema:{sourceSchemaVersion:175,objectCount:20813}});else expect(()=>recoveryCanonicalSourceProfile(175,profile.migrationRegistrySha256)).toThrow();
});
it('checks the same closed finance permissions before recognizing exact175 runtime history',async()=>{
 const query=vi.fn(async(sql:string)=>sql.startsWith('SELECT current_user=')?true:history);
 expect(await unclassifiedOutflowsAvailable(query)).toBe(true);expect(query.mock.calls[0]![0]).toContain('count(*)=18');expect(query.mock.calls[0]![0]).toContain("NOT has_function_privilege('crest_web'");
 const denied=vi.fn(async()=>false);expect(await unclassifiedOutflowsAvailable(denied)).toBe(false);expect(denied).toHaveBeenCalledTimes(1);
 const future=vi.fn(async(sql:string)=>sql.startsWith('SELECT current_user=')?true:[...history,{version:'20270601185600',name:'unknown'}]);expect(await unclassifiedOutflowsAvailable(future)).toBe(false);
});
