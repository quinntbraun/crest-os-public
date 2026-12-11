import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {it,expect} from 'vitest';
import {periodClose146SourceProfile as profile} from '../../src/tooling/period-close146-catalog';
import {registeredPostedOpeningBuild,registeredOpeningCommandBuild} from '../../src/bookkeeping/opening-runtime-build';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
const json=(path:string)=>JSON.parse(bytes(path).toString());
const adoption=json('planning/PERIOD_CLOSE146_ADOPTION.json');
it('registers the exact observed146 cohort and preserves the complete145 prefix',()=>{
 const prior=json(adoption.previousRegistry.file),current=json('tests/support/registered146-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(current.migrations).toHaveLength(146);expect(current.migrations.slice(0,145)).toEqual(prior.migrations);expect(hash(bytes('tests/support/registered146-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);
 expect(current.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});expect(adoption.parts).toHaveLength(8);expect(adoption.partLineEndings).toBe('LF');
 for(const part of adoption.parts){const original=Buffer.from(bytes(part.path).toString().replaceAll('\r\n','\n'));expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const row of prior.migrations)expect(hash(bytes('supabase/migrations/'+row.file))).toBe(row.sha256);
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
});
it('binds normal recovery and opening compatibility to146 without owner activation',()=>{
 expect(readRecoveryCaptureRegistry(bytes('tests/support/registered146-migration-checksums.json')).sourceSchemaVersion).toBe(146);expect(profile.registered).toBe(true);
 const build={sourceSchemaVersion:146,migrationRegistrySha256:profile.migrationRegistrySha256};expect(registeredPostedOpeningBuild(build)).toBe(true);expect(registeredOpeningCommandBuild(build)).toBe(true);expect(registeredPostedOpeningBuild({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);
 expect(hash(bytes('tests/support/registered146-security-export-coverage.json'))).toBe(adoption.coverage.sha256);const coverage=json('tests/support/registered146-security-export-coverage.json');expect(coverage.migrationCount).toBe(146);expect(coverage.tables).toHaveLength(212);expect(coverage.tables.slice(0,209)).toEqual(json(adoption.previousCoverage.file).tables);
 expect(json('tests/support/registered146-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:146});expect(adoption).toMatchObject({sourceRegistration:'registered',registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,periodLocked:false,completePortableExport:false,completeBackup:false});
});
