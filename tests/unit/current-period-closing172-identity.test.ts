import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {currentPeriodClosing172History,currentPeriodClosing172RegistryBytesMatch,currentPeriodClosing172SourceProfile as profile,currentPeriodClosing172Identity as tip} from '../../src/tooling/current-period-closing172-identity';
import {registeredPeriodClosingRuntimeBuild} from '../../src/bookkeeping/period-closing-runtime-build';
import {assemblePeriodClosing172Runtime} from '../../scripts/assemble-period-closing172-runtime.mjs';

it('binds the exact forward172 history and registry without admitting altered predecessors or future versions',async()=>{
 const frozen=JSON.parse(await readFile(new URL('../support/registered171-migration-checksums.json',import.meta.url),'utf8')),assembled=await assemblePeriodClosing172Runtime();
 const history=frozen.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
 expect(currentPeriodClosing172History([...history,tip])).toBe(true);
 expect(currentPeriodClosing172History([...history,{...tip,name:'other_permissions'}])).toBe(false);
 expect(currentPeriodClosing172History([...history,tip,{version:'20270528185600',name:'unknown'}])).toBe(false);
 const changed=history.map((row:{version:string;name:string},index:number)=>index===42?{...row,name:'changed_source'}:row);
 expect(currentPeriodClosing172History([...changed,tip])).toBe(false);
 frozen.migrations.push({version:assembled.migrationVersion,file:assembled.migrationVersion+'_'+assembled.migrationName+'.sql',sha256:assembled.sha256});
 const bytes=Buffer.from(JSON.stringify(frozen,null,2)+'\n');expect(currentPeriodClosing172RegistryBytesMatch(bytes)).toBe(true);expect(currentPeriodClosing172RegistryBytesMatch(Buffer.concat([bytes,Buffer.from(' ') ]))).toBe(false);
});
it('requires the exact registered closing identity and rejects altered or unknown caller fields',()=>{
 expect(profile.registered).toBe(true);expect(registeredPeriodClosingRuntimeBuild(profile)).toBe(true);
 for(const value of [null,undefined,{...profile,sourceSchemaVersion:173},{...profile,migrationRegistrySha256:'0'.repeat(64)}])expect(registeredPeriodClosingRuntimeBuild(value)).toBe(false);
});
