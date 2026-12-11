import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {run} from './recovery-drill.mjs';

// Start the CLI container before capture; the existing tool deadline must
// measure pg_dump, rather than repeatedly starting a Docker container.
export async function startRecoveryPostgresTool(containers){
 assert.equal(process.env.CREST_ENV,'test');assert(containers instanceof Set);
 const {testDatabaseImage}=JSON.parse(await readFile(new URL('../../release/toolchain.json',import.meta.url),'utf8'));
 assert.match(testDatabaseImage,/^supabase\/postgres:17\.11\.0\.006@sha256:[a-f0-9]{64}$/);
 const name='crest-recovery-pg-tool-'+randomUUID();
 await run('docker',['create','--name',name,'--read-only','--tmpfs','/tmp','--cap-drop','ALL','--security-opt','no-new-privileges',...(process.platform==='win32'?[]:['--network','host']),'--entrypoint','sleep',testDatabaseImage,'900']);
 containers.add(name);await run('docker',['start',name]);
 return Object.freeze({name,launch(command,args,environment){
  assert.equal(command,'pg_dump');assert(Array.isArray(args)&&args.every(value=>typeof value==='string'));
  const env={...environment,...(process.platform==='win32'&&environment.PGHOST?{PGHOST:'host.docker.internal'}:{})};
  return spawn('docker',['exec','--interactive',...Object.keys(env).filter(key=>key.startsWith('PG')).flatMap(key=>['--env',key]),name,'pg_dump',...args],{env,stdio:['pipe','pipe','pipe'],windowsHide:true});
 }});
}
