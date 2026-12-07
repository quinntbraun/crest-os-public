import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {readFile,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {startRecoveryPostgresTool} from '../support/recovery-postgres-tool.mjs';
import {run,recoveryCluster,privateWorkspace,keyPair,postgresTool} from '../support/recovery-drill.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {createRecoveryDatabaseCapture} from '../../src/tooling/recovery-database-capture.ts';

test('one isolated pinned Postgres CLI container serves repeated real tool checks and is removed afterward',async()=>{
 const containers=new Set();let name;
 try{
  const tool=await startRecoveryPostgresTool(containers);name=tool.name;assert.equal(containers.size,1);assert(containers.has(name));
  const inspect=JSON.parse((await run('docker',['inspect',name])).toString())[0];assert.equal(inspect.Config.Entrypoint[0],'sleep');assert.equal(inspect.HostConfig.ReadonlyRootfs,true);assert(inspect.HostConfig.CapDrop.includes('ALL'));
  const environment=Object.fromEntries(['PATH','SystemRoot','WINDIR','DOCKER_HOST'].filter(key=>process.env[key]!==undefined).map(key=>[key,process.env[key]]));
  for(let i=0;i<2;i++){
   const child=tool.launch('pg_dump',['--version'],environment);let stdout='',stderr='';child.stdout.on('data',chunk=>stdout+=chunk);child.stderr.on('data',chunk=>stderr+=chunk);child.stdin.end();
   const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});assert.equal(status,0);assert.equal(stderr,'');assert.match(stdout,/^pg_dump \(PostgreSQL\) 17\.11\s*$/);assert.equal(containers.size,1);
  }
  assert.throws(()=>tool.launch('psql',[],environment));
 }finally{for(const container of containers)await run('docker',['rm','--force',container]);}
 assert.equal((await run('docker',['ps','--all','--quiet','--filter','name=^/'+name+'$'])).toString().trim(),'');
});

test('the warm tool preserves actual held-snapshot capture, age encryption and independent PostgreSQL restoration',async()=>{
 const containers=new Set(),cluster=await recoveryCluster();let workspace,admin,reader,destinationCluster;
 try{
  const url=await cluster.database();admin=new pg.Client({connectionString:url});await admin.connect();
  await admin.query("CREATE TABLE public.warm_tool_fixture(amount bigint NOT NULL,note text NOT NULL); INSERT INTO public.warm_tool_fixture VALUES(9007199254740993,'Fictional warm-tool é 雪')");
  workspace=await privateWorkspace();const keys=await keyPair(workspace),tool=await startRecoveryPostgresTool(containers),age=fileURLToPath(new URL('../../.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url));
  const launch=(command,args,environment)=>command==='age'?spawn(age,args,{env:environment,stdio:['pipe','pipe','pipe'],windowsHide:true}):tool.launch(command,args,environment);
  const capture=createRecoveryDatabaseCapture(launch),client=new pg.Client({connectionString:url});await client.connect();
  const value=await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(60000),lease=>lease.capture(snapshot=>capture({environment:'test',connectionString:url,rootCertificate:null,workspace,snapshot,recipient:keys.recipient},new AbortController().signal)));
  const evidence=value.value.forRecoveryTools(),ciphertext=await readFile(evidence.path),header=Buffer.from('age-encryption.org/v1\n');assert(ciphertext.subarray(0,header.length).equals(header));assert.equal(evidence.snapshotId,value.snapshot.id);assert.equal(evidence.completeBackup,false);
  const plaintext=await run(age,['--decrypt','--identity',keys.path],{input:ciphertext});assert.equal(plaintext.subarray(0,5).toString(),'PGDMP');
  destinationCluster=await recoveryCluster();const destination=await destinationCluster.database();await postgresTool('pg_restore',destination,['--exit-on-error','--single-transaction'],plaintext);reader=new pg.Client({connectionString:destination});await reader.connect();
  assert.deepEqual((await reader.query('SELECT amount::text AS amount,note FROM public.warm_tool_fixture')).rows,[{amount:'9007199254740993',note:'Fictional warm-tool é 雪'}]);
 }finally{
  await reader?.end();await admin?.end();for(const name of containers)await run('docker',['rm','--force',name]);await destinationCluster?.close();await cluster.close();
  if(workspace){assert.equal(dirname(resolve(workspace)),fileURLToPath(new URL('../../.local/recovery-drill/',import.meta.url)).replace(/[\\/]$/,''));await rm(workspace,{recursive:true,force:true});}
 }
});
