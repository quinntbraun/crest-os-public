import {mkdir,mkdtemp,readFile,rmdir,unlink,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));

it('refuses even a presentation-only change to an unreviewed opening-funds rehearsal registry',async()=>{
 const {openingFunds139Candidate}=await import('../support/opening-funds139-candidate.mjs');
 const {workspaceExport140Candidate}=await import('../support/workspace-export140-candidate.mjs');
 const root=await mkdtemp(resolve('.local/unrecognized-opening-registry-'));
 const directory=join(root,'supabase'),file=join(directory,'migration-checksums.json');
 await mkdir(directory);
 try{
  await writeFile(file,Buffer.concat([await readFile('supabase/migration-checksums.json'),Buffer.from('\n')]));
  const prefix=vi.fn();
  await expect(openingFunds139Candidate({root,prefix})).rejects.toMatchObject({code:'ERR_ASSERTION'});
  await expect(workspaceExport140Candidate({root,prefix})).rejects.toMatchObject({code:'ERR_ASSERTION'});
  expect(prefix).not.toHaveBeenCalled();
 }finally{await unlink(file);await rmdir(directory);await rmdir(root);}
});
