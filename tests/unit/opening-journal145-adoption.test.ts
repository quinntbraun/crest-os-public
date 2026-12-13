import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {openingJournal145SourceProfile as profile} from '../../src/tooling/opening-journal145-catalog';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const json=(path:string)=>JSON.parse(bytes(path).toString());
const hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
const adoption=json('planning/OPENING_JOURNAL145_ADOPTION.json');
it('registers the exact observed four-part package without changing historical migrations',()=>{
 const prior=json(adoption.previousRegistry.file),current=json('tests/support/registered145-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(prior.migrations).toHaveLength(144);expect(current.migrations).toHaveLength(145);expect(current.migrations.slice(0,144)).toEqual(prior.migrations);
 expect(hash(bytes('tests/support/registered145-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);
 expect(current.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});
 expect(adoption.parts).toHaveLength(4);
 for(const part of adoption.parts){const original=bytes(part.path);expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const row of prior.migrations)expect(hash(bytes('supabase/migrations/'+row.file))).toBe(row.sha256);
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
});
it('preserves all source coverage and keeps installation, owner balances and activation separate',()=>{
 expect(json('tests/support/registered145-security-export-coverage.json')).toEqual({...json(adoption.previousCoverage.file),migrationCount:145});
 expect(json('tests/support/registered145-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:145});
 expect(profile.registered).toBe(true);
 expect(adoption).toMatchObject({registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,completePortableExport:false,completeBackup:false});
});
