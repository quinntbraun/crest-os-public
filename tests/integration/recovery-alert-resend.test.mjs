// Actual private Linux journal and HTTP exchange, with a loopback fake provider.
// No Resend account, credentials, live mail or complete-backup claims.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {mkdtemp,rm,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRecoveryAlertDispatcher} from '../../src/tooling/recovery-alert-dispatch.ts';
import {createResendRecoveryAlertDelivery} from '../../src/tooling/recovery-alert-resend.ts';

test('backup policy, private journal and mail acceptance preserve uncertainty and suppress repeats',{timeout:30000},async()=>{
 assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');
 const directory=await mkdtemp(join(tmpdir(),'crest-backup-mail-')),requests=[];
 let now='2026-12-11T12:00:00.000Z',snapshot=null,uncertain=false;
 const server=createServer(async(request,response)=>{
  const chunks=[];for await(const chunk of request)chunks.push(chunk);
  requests.push({path:request.url,headers:request.headers,body:JSON.parse(Buffer.concat(chunks).toString('utf8'))});
  if(uncertain){request.socket.destroy();return;}
  response.writeHead(200,{'content-type':'application/json'});response.end(JSON.stringify({id:'11111111-2222-4333-8444-555555555555'}));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();assert(address&&typeof address==='object');
 // Assert the production transport's fixed destination, then exercise native
 // HTTP entirely within the disposable fake-provider listener.
 const send=async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');return fetch('http://127.0.0.1:'+address.port+'/emails',options);};
 const deliver=()=>createResendRecoveryAlertDelivery({apiKey:'re_fictional_test_only_123456',sender:'backup@auth.example.test',ownerEmail:'owner@example.test'},send).deliver;
 const dispatch=()=>createRecoveryAlertDispatcher({directory,readLastVerifiedCompleteSnapshot:async()=>snapshot,deliver:deliver(),now:()=>now});
 const signal=()=>new AbortController().signal;
 try{
  const first=await dispatch()(signal());assert.equal(first.delivery,'acknowledged');assert.equal(first.completeBackup,false);assert.equal(requests.length,1);
  const body=requests[0].body;assert.deepEqual(body.to,['owner@example.test']);assert.match(body.subject,/needs setup/);assert(!JSON.stringify(body).includes('fictional_test_only'));
  assert.match(requests[0].headers['idempotency-key'],/^crest-backup-alert\/[a-f0-9]{64}$/);
  // A fresh transport and dispatcher still use the durable journal.
  assert.equal((await dispatch()(signal())).delivery,'not_needed');assert.equal(requests.length,1);
  now='2026-12-12T12:00:00.000Z';uncertain=true;
  const lost=await dispatch()(signal());assert.equal(lost.delivery,'unknown');assert.equal(requests.length,2);
  assert.equal((await dispatch()(signal())).delivery,'not_needed');assert.equal(requests.length,2);
  const records=await Promise.all((await readdir(directory)).map(name=>readFile(join(directory,name),'utf8')));assert(records.some(text=>text.includes('"delivery":"unknown"')));assert(!records.join('').includes('re_fictional_test_only'));
  // The test supplies a fictional verified-catalog observation, not authority.
  snapshot='2026-12-12T12:01:00.000Z';now='2026-12-12T12:02:00.000Z';uncertain=false;
  const restored=await dispatch()(signal());assert.equal(restored.delivery,'acknowledged');assert.equal(restored.completeBackup,false);assert.equal(requests.length,3);assert.match(requests[2].body.subject,/restored/);
  assert.equal((await dispatch()(signal())).delivery,'not_needed');assert.equal(requests.length,3);
 }finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  // mkdtemp supplies the exact task-owned directory; never remove its parent.
  assert.equal(directory.startsWith(join(tmpdir(),'crest-backup-mail-')),true);await rm(directory,{recursive:true,force:true});
 }
});
