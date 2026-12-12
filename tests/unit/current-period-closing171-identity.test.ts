import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {currentPeriodClosing171History,currentPeriodClosing171Identity as identity,currentPeriodClosing171RegistryBytesMatch,currentPeriodClosing171SourceProfile as profile} from '../../src/tooling/current-period-closing171-identity';
import {currentPeriodClosing171RecoveryCatalog as catalog} from '../../src/tooling/current-period-closing171-catalog';
import {recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';

const base=JSON.parse(readFileSync('tests/support/current170-frozen-migration-checksums.json','utf8')) as {schemaVersion:number;migrations:{version:string;file:string;sha256:string}[]};
const registry={...base,migrations:[...base.migrations,{version:identity.version,file:identity.version+'_'+identity.name+'.sql',sha256:profile.migrationSha256}]};
const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));

it('binds the complete existing170 prefix and the exact closing tail',()=>{
 expect(currentPeriodClosing171History(history)).toBe(true);
 for(const rows of [null,undefined,history.slice(0,170),[...history,history[170]!],history.map((row,index)=>index===0?{...row,name:'altered_predecessor'}:row),history.map((row,index)=>index===170?{...row,version:'20270528185401'}:row),history.map((row,index)=>index===170?{...row,name:'unknown_successor'}:row)])expect(currentPeriodClosing171History(rows)).toBe(false);
});

it('admits only the recorded full registry bytes, including every migration checksum',()=>{
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');expect(currentPeriodClosing171RegistryBytesMatch(bytes)).toBe(true);
 const altered=structuredClone(registry);altered.migrations[0]!.sha256='0'.repeat(64);
 expect(currentPeriodClosing171RegistryBytesMatch(Buffer.from(JSON.stringify(altered,null,2)+'\n'))).toBe(false);
 expect(currentPeriodClosing171RegistryBytesMatch(Buffer.concat([bytes,Buffer.from('\n')]))).toBe(false);
});

it('records exact observed catalogs with candidate registration and production backup still incomplete',()=>{
 const observed=JSON.parse(readFileSync('planning/CURRENT_PERIOD_CLOSING171_CATALOG.json','utf8')) as Record<string,unknown>;
 expect(catalog.routineSha256).toBe(observed.routineSha256);expect(catalog.schemaSha256).toBe(observed.rawSchemaSha256);
 expect(catalog.routineCount).toBe(observed.routineCount);expect(catalog.schemaObjectCount).toBe(observed.rawSchemaObjectCount);
 expect(profile.registered).toBe(true);expect(catalog.registered).toBe(true);expect(catalog.normalRecoveryAdmission).toBe(true);expect(catalog.completeBackup).toBe(false);
 expect(recoverySourceProfileMatches(171,profile.migrationRegistrySha256)).toBe(true);
});
