import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {unclassified173PredecessorGuard} from '../../scripts/unclassified173-predecessor.mjs';

it('requires every exact172 predecessor row and refuses a caller-supplied successor or digest expression',async()=>{
 const registry=JSON.parse(await readFile(new URL('../support/registered172-migration-checksums.json',import.meta.url),'utf8'));
 const history=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
 expect(unclassified173PredecessorGuard({history,routineSha256:'a'.repeat(64)})).toContain('actual_count<>1960');
 for(const rows of [history.slice(0,171),[...history,{version:'20270528185600',name:'unknown'}],history.map((row:{version:string;name:string},index:number)=>index===0?{...row,name:'changed'}:row)])expect(()=>unclassified173PredecessorGuard({history:rows,routineSha256:'a'.repeat(64)})).toThrow();
 for(const digest of ['',null,'a'.repeat(63),"'; SELECT 1; --"])expect(()=>unclassified173PredecessorGuard({history,routineSha256:digest})).toThrow();
});
