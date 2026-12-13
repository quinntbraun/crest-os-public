import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import compatibility from '../support/registered169-compatibility.json';
import {managedBackup169SourceProfile as profile} from '../../src/tooling/managed-backup169-catalog';
import {managedProvider168SourceProfile as previous} from '../../src/tooling/managed-provider168-catalog';
import {managedBackup169History,managedBackup169Tip} from '../../src/tooling/managed-backup169-identity';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
import {currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory';
import {formatInstanceSourceExport169} from '../../src/tooling/operator-source-export';
const hash=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
it('registers exactly one append-only read-role migration and keeps activation blocked',()=>{
 const bytes=readFileSync('tests/support/registered169-migration-checksums.json'),old=readFileSync('tests/support/registered168-migration-checksums.json'),registry=JSON.parse(bytes.toString()),frozen=JSON.parse(old.toString());
 expect(hash(bytes)).toBe(profile.migrationRegistrySha256);expect(hash(old)).toBe(previous.migrationRegistrySha256);
 expect(registry.migrations).toHaveLength(169);expect(registry.migrations.slice(0,168)).toEqual(frozen.migrations);
 for(const entry of frozen.migrations)expect(hash(readFileSync('supabase/migrations/'+entry.file))).toBe(entry.sha256);
 expect(hash(readFileSync('supabase/migrations/20270528185200_managed_backup_read_access.sql'))).toBe(profile.migrationSha256);
 expect(readRecoveryCaptureRegistry(bytes).sourceSchemaVersion).toBe(169);
 expect(compatibility.schemaMaximum).toBe(169);expect(compatibility.productionActivation).toBe('blocked');
 for(const changed of [Buffer.concat([bytes,Buffer.from(' ')]),Buffer.from(bytes.toString().replace(profile.migrationSha256,'0'.repeat(64)))])expect(()=>readRecoveryCaptureRegistry(changed)).toThrow();
});
it('pins the explicit membership catalog while preserving all existing routines and data projections',()=>{
 const actual=recoveryCanonicalSourceProfile(169,profile.migrationRegistrySha256);
 expect(actual.registered).toBe(true);expect(actual.routines.sha256).toBe(previous.routineSha256);expect(actual.routines.routineCount).toBe(1931);
 expect(actual.schema.objectCount).toBe(previous.schemaObjectCount+1);expect(actual.schema.sha256).toBe(profile.schemaSha256);
 expect(currentBusinessBindingMatches('crest.current-business-rows.v25',169)).toBe(true);expect(currentBusinessBindingMatches('crest.current-business-rows.v25',170)).toBe(false);
 for(const [version,digest]of [[168,profile.migrationRegistrySha256],[169,previous.migrationRegistrySha256],[170,profile.migrationRegistrySha256],[169,'a'.repeat(64)]])expect(recoverySourceProfileMatches(version,digest)).toBe(false);
});
it('never admits the special read-role allowance under a historical, renamed or future history',()=>{
 const rows=JSON.parse(readFileSync('tests/support/registered169-migration-checksums.json','utf8')).migrations.map((m:{version:string;file:string})=>({version:m.version,name:m.file.slice(15,-4)}));
 expect(managedBackup169History(rows)).toBe(true);
 expect(managedBackup169Tip({count:169,version:profile.migrationVersion,name:profile.migrationName})).toBe(true);
 for(const changed of [rows.slice(0,168),[...rows,{version:'20270529185200',name:'future'}],rows.map((r:object,i:number)=>i===168?{version:profile.migrationVersion,name:'wrong'}:r)])expect(managedBackup169History(changed)).toBe(false);
 for(const patch of [{count:168},{count:170},{name:'period_closing'},{version:'20270528185100'}])expect(managedBackup169Tip({count:169,version:profile.migrationVersion,name:profile.migrationName,...patch})).toBe(false);
});
it('refuses fabricated private169 source captures',()=>{
 expect(()=>formatInstanceSourceExport169({forRecoveryTools:()=>({profile:'crest.private-instance-source169.v1',sourceSchemaVersion:169,sources:[]})})).toThrow('OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED');
});
