// Test-only Linux child: no Docker socket/CLI, source database or provider keys.
// Two explicit loopback proxies reach only the parent-owned synthetic services.
import assert from 'node:assert/strict';
import {createServer,connect} from 'node:net';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const root='/tmp/crest-linux-restore',workspace=root+'/recovered',proxies=[],sockets=new Set();
try{
 assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_NATIVE_RESTORE_TOOLS,'1');assert.equal(process.env.CREST_TEST_DATABASE_URL,undefined);assert.equal(process.env.PGPASSWORD,undefined);
 let length=0;const chunks=[];for await(const chunk of process.stdin){length+=chunk.length;assert(length<=2097152);chunks.push(chunk);}const bytes=Buffer.concat(chunks);const envelope=JSON.parse(bytes.toString('utf8'));bytes.fill(0);assert.deepEqual(Object.keys(envelope).sort(),['ageIdentity','input']);const input=envelope.input;
 assert.equal(input.expected.sourceSchemaVersion,146);assert.equal(input.expectedCountRecords,3);assert.equal(input.actualImage,false);assert.match(envelope.ageIdentity,/AGE-SECRET-KEY-1[A-Z0-9]+/);assert(envelope.ageIdentity.length<4096);
 const vault=new URL(input.endpoint),database=new URL(input.destination);assert.equal(vault.hostname,'127.0.0.1');assert.equal(vault.protocol,'http:');assert.equal(vault.pathname,'/');assert(!vault.username&&!vault.password&&!vault.search&&!vault.hash);assert.equal(database.hostname,'127.0.0.1');assert.match(database.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);assert(database.username&&database.password&&!database.search&&!database.hash);
 const ports=[Number(vault.port),Number(database.port)];assert.equal(new Set(ports).size,2);assert(ports.every(port=>Number.isInteger(port)&&port>1024&&port<=65535));
 for(const port of ports){const proxy=createServer(local=>{sockets.add(local);const upstream=connect({host:'host.docker.internal',port});sockets.add(upstream);local.on('error',()=>upstream.destroy());upstream.on('error',()=>local.destroy());local.once('close',()=>{sockets.delete(local);upstream.destroy();});upstream.once('close',()=>{sockets.delete(upstream);local.destroy();});local.pipe(upstream);upstream.pipe(local);});proxies.push(proxy);await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(port,'127.0.0.1',resolve);});}
 await mkdir(root,{mode:0o700});await mkdir(workspace,{mode:0o700});const identityFile=root+'/identity.txt',profile=root+'/input.json',output=workspace+'/restore-output.json';await writeFile(identityFile,envelope.ageIdentity,{flag:'wx',mode:0o600});envelope.ageIdentity='';
 await writeFile(profile,JSON.stringify({...input,workspace,identityFile,age:'/opt/crest-age/age',output})+'\n',{flag:'wx',mode:0o600});
 const child=spawn(process.execPath,['--conditions=react-server','tests/support/restore-coordinated-run.mjs',profile],{env:{...process.env,CREST_ENV:'test',CREST_TEST_NATIVE_RESTORE_TOOLS:'1'},stdio:['ignore','pipe','pipe']});let diagnostic='';for(const stream of[child.stdout,child.stderr])stream.on('data',chunk=>{diagnostic+=chunk;if(diagnostic.length>32768)child.kill('SIGKILL');});const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
 if(code!==0){process.stderr.write(diagnostic);throw Error('RESTORE_CHILD_REFUSED');}
 const result=JSON.parse(await readFile(output,'utf8'));assert.equal(result.localWriteFence.localSessionsInvalidated,true);assert.equal(result.localWriteFence.reopenAuthorized,false);assert.equal(result.fenceJournal.databaseCommitAcknowledged,true);assert.match(result.fenceJournal.commitSha256,/^[a-f0-9]{64}$/);
 process.stdout.write(JSON.stringify({result,linuxExecution:{sourceReadOnly:true,dockerSocketExposed:false,nativePostgresTools:true,actualDurableFenceJournal:true,applicationStarted:false}})+'\n');
 // Keep the ephemeral files mounted until the owning parent has copied the
 // completed, now-stable observation. Stopping a tmpfs container erases them.
 let copied=false;const deadline=Date.now()+60000;while(Date.now()<deadline){try{copied=(await readFile(root+'/observation-copied','utf8'))===result.fenceJournal.commitSha256+'\n';if(copied)break;}catch(error){if(error?.code!=='ENOENT')throw error;}await delay(200);}assert(copied,'PARENT_OBSERVATION_ACK_REQUIRED');
}catch{console.error('LINUX_RECOVERY_RESTORE_FIXTURE_REFUSED');process.exitCode=1;}finally{for(const socket of sockets)socket.destroy();await Promise.all(proxies.map(proxy=>new Promise(resolve=>proxy.close(resolve))));}
