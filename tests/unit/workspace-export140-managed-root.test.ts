import {expect,it,vi} from 'vitest';
import {readFile,mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {workspaceExport140Candidate} from '../support/workspace-export140-candidate.mjs';
it('verifies the exact current root and original139 prefix before dispatching the isolated140 builder',async()=>{
 const prefix=vi.fn(()=>{throw Error('VERIFIED_PREFIX_BOUNDARY');});
 await expect(workspaceExport140Candidate({root:fileURLToPath(new URL('../../',import.meta.url)),prefix})).rejects.toThrow('VERIFIED_PREFIX_BOUNDARY');expect(prefix).toHaveBeenCalledExactlyOnceWith(139);
});
it.each(['changed169','future170'])('refuses an unreviewed140 test packaging root before prefix dispatch: %s',async kind=>{
 const directory=await mkdtemp(join(tmpdir(),'crest-140-root-'));try{
  await mkdir(join(directory,'supabase'));const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));
  if(kind==='changed169')registry.migrations[0].sha256='a'.repeat(64);else registry.migrations.push({version:'20270529185200',file:'20270529185200_unreviewed.sql',sha256:'b'.repeat(64)});
  await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');const prefix=vi.fn();await expect(workspaceExport140Candidate({root:directory,prefix})).rejects.toThrow();expect(prefix).not.toHaveBeenCalled();
 }finally{await rm(directory,{recursive:true,force:true});}
});
