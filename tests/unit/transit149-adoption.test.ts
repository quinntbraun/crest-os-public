import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {it,expect} from 'vitest';
import {transit149SourceProfile as profile} from '../../src/tooling/transit149-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
const json=(path:string)=>JSON.parse(bytes(path).toString());
const adoption=json('planning/TRANSFER_REPORT149_ADOPTION.json');
it('registers the exact restored transfer migration and preserves every148 migration byte',()=>{
 const prior=json(adoption.previousRegistry.file),root=json('tests/support/registered149-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(root.migrations).toHaveLength(149);expect(root.migrations.slice(0,148)).toEqual(prior.migrations);expect(hash(bytes('tests/support/registered149-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);
 expect(root.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});expect(adoption.parts).toHaveLength(3);
 for(const part of adoption.parts){const original=bytes(part.path);expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const row of prior.migrations)expect(hash(bytes('supabase/migrations/'+row.file))).toBe(row.sha256);
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
 expect(readRecoveryCaptureRegistry(bytes(adoption.previousRegistry.file)).sourceSchemaVersion).toBe(148);
});
it('binds normal source registration without claiming installation or accounting activation',()=>{
 expect(profile.registered).toBe(true);expect(readRecoveryCaptureRegistry(bytes('tests/support/registered149-migration-checksums.json')).sourceSchemaVersion).toBe(149);
 const coverage=json('tests/support/registered149-security-export-coverage.json'),prior=json(adoption.previousCoverage.file);expect(coverage.migrationCount).toBe(149);expect(coverage.tables).toHaveLength(215);expect(hash(bytes('tests/support/registered149-security-export-coverage.json'))).toBe(adoption.coverage.sha256);
 for(const old of prior.tables){const current=coverage.tables.find((row:{table:string})=>row.table===old.table);expect(current).toBeDefined();expect(current.required.slice(0,old.required.length)).toEqual(old.required);expect(current.excluded).toEqual(old.excluded);expect(current.scope).toBe(old.scope);}
 expect(json('tests/support/registered149-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:149});expect(adoption).toMatchObject({registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,periodLocked:false,completePortableExport:false,completeBackup:false});
});
