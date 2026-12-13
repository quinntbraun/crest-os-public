import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {it,expect} from 'vitest';
import {businessTransfer147SourceProfile as profile} from '../../src/tooling/business-transfer147-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
const json=(path:string)=>JSON.parse(bytes(path).toString());
const adoption=json('planning/BUSINESS_TRANSFER147_ADOPTION.json');
it('registers the exact restored transfer migration and preserves every146 migration byte',()=>{
 const prior=json(adoption.previousRegistry.file),root=json('tests/support/registered147-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(root.migrations).toHaveLength(147);expect(root.migrations.slice(0,146)).toEqual(prior.migrations);expect(hash(bytes('tests/support/registered147-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);
 expect(root.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});expect(adoption.parts).toHaveLength(10);
 for(const part of adoption.parts){const original=bytes(part.path);expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const row of prior.migrations)expect(hash(bytes('supabase/migrations/'+row.file))).toBe(row.sha256);
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
 expect(readRecoveryCaptureRegistry(bytes(adoption.previousRegistry.file)).sourceSchemaVersion).toBe(146);
});
it('binds normal source registration without claiming installation or accounting activation',()=>{
 expect(profile.registered).toBe(true);expect(readRecoveryCaptureRegistry(bytes('tests/support/registered147-migration-checksums.json')).sourceSchemaVersion).toBe(147);
 const coverage=json('tests/support/registered147-security-export-coverage.json'),prior=json(adoption.previousCoverage.file);expect(coverage.migrationCount).toBe(147);expect(coverage.tables).toHaveLength(214);expect(hash(bytes('tests/support/registered147-security-export-coverage.json'))).toBe(adoption.coverage.sha256);
 for(const old of prior.tables){const current=coverage.tables.find((row:{table:string})=>row.table===old.table);expect(current).toBeDefined();expect(current.required.slice(0,old.required.length)).toEqual(old.required);expect(current.excluded).toEqual(old.excluded);expect(current.scope).toBe(old.scope);}
 expect(json('tests/support/registered147-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:147});expect(adoption).toMatchObject({registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,periodLocked:false,completePortableExport:false,completeBackup:false});
});
