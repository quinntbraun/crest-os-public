import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {openingPosted144SourceProfile as profile} from '../../src/tooling/opening-posted144-catalog';
import {openingPosted144SourceInventory} from '../../src/tooling/opening-posted144-source-inventory';
import {openingPostedSourceExtensions} from '../../src/bookkeeping/opening-posted-source-columns';
import {currentBusinessSourceInventory144} from '../../src/security/current-business-source-inventory';
import {recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {financePostingSchema} from '../../src/bookkeeping/finance-posting-schema';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url)),json=(path:string)=>JSON.parse(bytes(path).toString()),hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex'),adoption=json('planning/OPENING_POSTED144_ADOPTION.json');
it('registers exactly the observed38-part package and preserves every registered143 migration byte',()=>{
 const prior=json(adoption.previousRegistry.file),current=json('tests/support/registered144-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(current.migrations).toHaveLength(144);expect(current.migrations.slice(0,143)).toEqual(prior.migrations);expect(hash(bytes('tests/support/registered144-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);expect(adoption.parts).toHaveLength(38);
 expect(current.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});
 for(const old of prior.migrations)expect(hash(bytes('supabase/migrations/'+old.file))).toBe(old.sha256);
 for(const part of adoption.parts){const original=bytes(part.path);expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
 expect(readRecoveryCaptureRegistry(bytes('tests/support/registered144-migration-checksums.json')).sourceSchemaVersion).toBe(144);
});
it('retains all prior coverage while explicitly adding typed opening columns and seven tables',()=>{
 const prior=json(adoption.previousCoverage.file),current=json('tests/support/registered144-security-export-coverage.json');expect(current.migrationCount).toBe(144);expect(current.tables).toHaveLength(209);
 for(const old of prior.tables){const extension=openingPostedSourceExtensions.find(row=>row.source===old.table);expect(current.tables.find((row:{table:string})=>row.table===old.table)).toEqual(extension?{...old,required:[...old.required,...extension.columns]}:old);}
 expect(current.tables.map((row:{table:string})=>row.table).sort()).toEqual(openingPosted144SourceInventory.map(row=>row.source));expect(currentBusinessSourceInventory144).toHaveLength(187);
 expect(json('tests/support/registered144-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:144});
});
it('registers exact recovery identities without approving an opening or enabling production',()=>{
 expect(recoveryCanonicalSourceProfile(144,profile.migrationRegistrySha256)).toMatchObject({registered:true,routines:{routineCount:1424},schema:{objectCount:16831}});
 expect(()=>recoveryCanonicalSourceProfile(144,'b'.repeat(64))).toThrow();expect(()=>recoveryCanonicalSourceProfile(145,profile.migrationRegistrySha256)).toThrow();
 expect(financePostingSchema(143)).toBe(109);expect(financePostingSchema(144)).toBe(144);
 expect(adoption).toMatchObject({registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,completePortableExport:false,completeBackup:false});
});
