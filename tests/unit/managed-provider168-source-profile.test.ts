import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import compatibility from '../support/registered168-compatibility.json';
import {managedProvider168SourceProfile as profile,managedProvider168History} from '../../src/tooling/managed-provider168-catalog';
import {ownerWorkspace167SourceProfile as previous} from '../../src/tooling/owner-workspace167-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory';
import {formatInstanceSourceExport168} from '../../src/tooling/operator-source-export';
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
it('registers only the exact append-only compatibility successor and leaves production blocked',()=>{
 const bytes=readFileSync('tests/support/registered168-migration-checksums.json'),old=readFileSync('tests/support/registered167-migration-checksums.json'),registry=JSON.parse(bytes.toString()),frozen=JSON.parse(old.toString());
 expect(hash(old)).toBe(previous.migrationRegistrySha256);expect(hash(bytes)).toBe(profile.migrationRegistrySha256);
 expect(registry.migrations.slice(0,167)).toEqual(frozen.migrations);expect(registry.migrations).toHaveLength(168);
 for(const entry of frozen.migrations)expect(hash(readFileSync('supabase/migrations/'+entry.file))).toBe(entry.sha256);
 expect(hash(readFileSync('supabase/migrations/20270528185100_managed_provider_compatibility.sql'))).toBe(profile.migrationSha256);
 expect(compatibility.schemaMaximum).toBe(168);expect(compatibility.productionActivation).toBe('blocked');
 expect(readRecoveryCaptureRegistry(bytes).sourceSchemaVersion).toBe(168);
 for(const altered of [Buffer.concat([bytes,Buffer.from(' ')]),Buffer.from(bytes.toString().replace(profile.migrationSha256,'0'.repeat(64)))])expect(()=>readRecoveryCaptureRegistry(altered)).toThrow();
});
it('binds the actual new routine identity while preserving the unchanged business schema catalog',()=>{
 const canonical=recoveryCanonicalSourceProfile(168,profile.migrationRegistrySha256);
 expect(canonical.registered).toBe(true);expect(canonical.routines.routineCount).toBe(previous.routineCount+1);
 expect(canonical.routines.sha256).toBe(profile.routineSha256);expect(canonical.schema.sha256).toBe(previous.schemaSha256);
 for(const [version,digest]of [[167,profile.migrationRegistrySha256],[168,previous.migrationRegistrySha256],[169,profile.migrationRegistrySha256],[168,'d'.repeat(64)]])expect(recoverySourceProfileMatches(version,digest)).toBe(false);
});
it('requires both the preceding workspace identity and compatibility successor without admitting a different held168',()=>{
 const rows=JSON.parse(readFileSync('tests/support/registered168-migration-checksums.json','utf8')).migrations.map((m:{version:string;file:string})=>({version:m.version,name:m.file.slice(15,-4)}));
 expect(managedProvider168History(rows)).toBe(true);
 for(const mutated of [rows.slice(0,167),[...rows,{version:'20270529185100',name:'unknown'}],rows.map((r:object,i:number)=>i===167?{version:'20270528185000',name:'period_closing'}:r),rows.map((r:object,i:number)=>i===166?{version:'20270527185000',name:'other'}:r)])expect(managedProvider168History(mutated)).toBe(false);
});
it('reuses only the unchanged row protocol and refuses forged private operator captures',()=>{
 expect(currentBusinessBindingMatches('crest.current-business-rows.v25',167)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v25',168)).toBe(true);
 expect(currentBusinessBindingMatches('crest.current-business-rows.v25',169)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v25',170)).toBe(false);
 expect(()=>formatInstanceSourceExport168({forRecoveryTools:()=>({profile:'crest.private-instance-source168.v1',sourceSchemaVersion:168,sources:[]})})).toThrow('OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED');
});
