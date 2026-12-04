import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {openingBalanceDetails143SourceProfile as profile} from '../../src/tooling/opening-balance-details143-catalog';
import {openingBalanceDetails143SourceInventory} from '../../src/tooling/opening-balance-details143-source-inventory';
import {currentBusinessSourceInventory143} from '../../src/security/current-business-source-inventory';
import {recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {financePostingSchema} from '../../src/bookkeeping/finance-posting-schema';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url)),json=(path:string)=>JSON.parse(bytes(path).toString()),hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex'),adoption=json('planning/OPENING_BALANCE143_ADOPTION.json');
it('registers exactly the observed nine-part package while retaining all142 migration identities',()=>{
 const prior=json(adoption.previousRegistry.file),current=json('tests/support/registered143-migration-checksums.json'),source=bytes(adoption.migration.file);
 expect(current.migrations).toHaveLength(143);expect(current.migrations.slice(0,142)).toEqual(prior.migrations);expect(hash(bytes('tests/support/registered143-migration-checksums.json'))).toBe(profile.migrationRegistrySha256);expect(hash(source)).toBe(profile.migrationSha256);expect(adoption.parts).toHaveLength(9);
 expect(current.migrations.at(-1)).toEqual({version:adoption.migration.version,file:adoption.migration.file.split('/').at(-1),sha256:profile.migrationSha256});
 for(const part of adoption.parts){const original=bytes(part.path);expect(hash(original)).toBe(part.sha256);expect(source.subarray(part.offset,part.offset+part.bytes)).toEqual(original);}
 for(const old of[adoption.previousRegistry,adoption.previousCoverage,adoption.previousCompatibility])expect(hash(bytes(old.file))).toBe(old.sha256);
 expect(readRecoveryCaptureRegistry(bytes('tests/support/registered143-migration-checksums.json')).sourceSchemaVersion).toBe(143);
});
it('adds exactly four source tables and preserves the frozen142 coverage and release hold',()=>{
 const prior=json(adoption.previousCoverage.file),current=json('tests/support/registered143-security-export-coverage.json');expect(current.migrationCount).toBe(143);expect(current.tables.slice(0,prior.tables.length)).toEqual(prior.tables);expect(current.tables).toHaveLength(202);
 expect(current.tables.map((row:{table:string})=>row.table).sort()).toEqual(openingBalanceDetails143SourceInventory.map(row=>row.source));expect(currentBusinessSourceInventory143).toHaveLength(180);
 expect(json('tests/support/registered143-compatibility.json')).toEqual({...json(adoption.previousCompatibility.file),schemaMaximum:143});
});
it('keeps financial semantics unchanged and distinguishes source registration from actual launch',()=>{
 expect(recoveryCanonicalSourceProfile(143,profile.migrationRegistrySha256)).toMatchObject({registered:true,routines:{routineCount:1358},schema:{objectCount:16244}});
 expect(financePostingSchema(143)).toBe(109);expect(financePostingSchema(144)).toBe(144);
 expect(adoption).toMatchObject({registeredSourceOnly:true,ownerDatabaseApplied:false,productionDatabaseApplied:false,productionActivation:'blocked',openingBalancesApproved:false,openingJournalPosted:false,completePortableExport:false,completeBackup:false});
});
