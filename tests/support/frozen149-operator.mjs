// Historical test composition only: run the unchanged operator entry point in
// its own source workspace bound to the accepted frozen149 registry. Never
// replace the current checkout's registry or relax the production command.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {constants} from 'node:fs';
import {copyFile,lstat,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';

export async function runFrozen149OperatorSourceCommand(args,signal){
 assert.equal(process.env.CREST_ENV,'test');assert.equal(args.length,1);
 const root=resolve('.'),registry=await readFile(join(root,'tests/support/registered149-migration-checksums.json'));
 assert.equal(readRecoveryCaptureRegistry(registry).sourceSchemaVersion,149);
 const directory=await mkdtemp(join(root,'.local/frozen149-operator-'));
 try{
  const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','--','src','package.json'],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/);
  for(const file of files){
   assert((file.startsWith('src/')||file==='package.json')&&!file.includes('..')&&!file.includes('\\'));
   const source=join(root,file),destination=join(directory,file),stat=await lstat(source);assert(stat.isFile()&&!stat.isSymbolicLink());
   await mkdir(dirname(destination),{recursive:true,mode:0o700});await copyFile(source,destination,constants.COPYFILE_EXCL);
  }
  await mkdir(join(directory,'supabase'),{mode:0o700});await writeFile(join(directory,'supabase/migration-checksums.json'),registry,{flag:'wx',mode:0o600});
  const {runOperatorSourceCommand}=await import(pathToFileURL(join(directory,'src/tooling/operator-source-command.ts')).href);
  const result=await runOperatorSourceCommand(args,signal);assert.equal(result.sourceSchemaVersion,149);return result;
 }finally{
  assert(dirname(directory)===join(root,'.local'));await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});
 }
}
