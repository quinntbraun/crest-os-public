import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {currentClosingExport173History,currentClosingExport173RegistryBytesMatch,currentClosingExport173SourceProfile as profile} from '../../src/tooling/current-closing-export173-identity';
import {registeredPeriodClosingRuntimeBuild} from '../../src/bookkeeping/period-closing-runtime-build';
import {registeredOwnerWorkspace167Build} from '../../src/bookkeeping/owner-money-runtime-build';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';

const json=async(path:string)=>JSON.parse(await readFile(new URL('../../'+path,import.meta.url),'utf8'));
it('appends the exact verified closing export migration without changing any prior bytes or coverage entry',async()=>{
 const bytes=await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url)),registry=JSON.parse(bytes.toString()),prior=await json('tests/support/registered172-migration-checksums.json');
 expect(registry.migrations).toHaveLength(173);expect(registry.migrations.slice(0,172)).toEqual(prior.migrations);expect(currentClosingExport173RegistryBytesMatch(bytes)).toBe(true);expect(currentClosingExport173RegistryBytesMatch(Buffer.concat([bytes,Buffer.from(' ') ]))).toBe(false);
 for(const migration of registry.migrations){const sql=await readFile(new URL('../../supabase/migrations/'+migration.file,import.meta.url));expect(createHash('sha256').update(sql).digest('hex')).toBe(migration.sha256);}
 const coverage=await json('tests/support/registered173-export-coverage.json'),frozen=await json('tests/support/registered172-export-coverage.json');expect(coverage.migrationCount).toBe(173);expect(coverage.tables).toEqual(frozen.tables);
 const compatibility=await json('tests/support/registered173-compatibility.json');expect(compatibility).toEqual({...await json('tests/support/registered172-compatibility.json'),schemaMaximum:173});expect(compatibility.productionActivation).toBe('blocked');
});
it('distinguishes this full history from the held accounting proposal and all changed or unknown sources',async()=>{
 const registry=await json('tests/support/registered173-migration-checksums.json'),history=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));expect(currentClosingExport173History(history)).toBe(true);
 const changed=history.map((row:{version:string;name:string},index:number)=>index===42?{...row,name:'altered'}:row);expect(currentClosingExport173History(changed)).toBe(false);
 expect(currentClosingExport173History([...history.slice(0,172),{...history[172],name:'unclassified_money_current'}])).toBe(false);expect(currentClosingExport173History([...history,{version:'20270528185700',name:'unknown'}])).toBe(false);
});
it('requires the registered exact build and recovery tuple while preserving every prior financial check',()=>{
 expect(profile.registered).toBe(true);expect(registeredPeriodClosingRuntimeBuild(profile)).toBe(true);expect(registeredOwnerWorkspace167Build(profile)).toBe(true);expect(recoverySourceProfileMatches(173,profile.migrationRegistrySha256)).toBe(true);
 const selected=recoveryCanonicalSourceProfile(173,profile.migrationRegistrySha256);expect(selected.registered).toBe(true);expect(selected.routines.routineCount).toBe(1964);expect(selected.schema.objectCount).toBe(20008);
 for(const value of [null,undefined,{...profile,sourceSchemaVersion:174},{...profile,migrationRegistrySha256:'0'.repeat(64)}]){expect(registeredPeriodClosingRuntimeBuild(value)).toBe(false);expect(registeredOwnerWorkspace167Build(value)).toBe(false);}
 expect(recoverySourceProfileMatches(174,profile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(173,'0'.repeat(64))).toBe(false);
});
