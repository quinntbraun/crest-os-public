import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {S3Client} from '@aws-sdk/client-s3';
import {createRecoveryObjectDestination} from '../../src/tooling/recovery-object-destination.ts';
import {applyPeriodClosing168RecoveryObjects,applyRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';
import {verifiedPeriodClosing168PreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {recoveryObjectDestinationHttp} from './recovery-object-destination-http.mjs';
import {recoveryObjectJournalFixture} from './recovery-object-journal-fixture.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex'),slots=['expense_receipt','supplier_document','condition_photo','quarantine'];

export async function exerciseClosingObjectApply168({prepared,workspace,original,signal}){
 const source=verifiedPeriodClosing168PreparedObjects(prepared),root=join(workspace,'closing-object-apply');await mkdir(root,{mode:0o700});
 const http=recoveryObjectDestinationHttp(async({bucket,key,bytes,contentType})=>{
  const binding=sha('crest.restore.destination.v1\0'+'f'.repeat(32)+'\0'+bucket),quarantine=key.startsWith('quarantine/'),sourceKey=quarantine?key.split('/').slice(3).join('/'):key,file=source.objects.find(f=>f.key===sourceKey);assert(file);assert.equal(file.retention,quarantine?'quarantine':'published');assert.deepEqual(bytes,original.files.get(sourceKey));assert.equal(contentType,quarantine?'application/octet-stream':file.contentType);
  let reserved=false;for(const path of (await readdir(root,{recursive:true})).filter(path=>path.endsWith('.reserved.json'))){const value=JSON.parse(await readFile(join(root,path),'utf8'));if(value.binding===binding&&value.key===key&&value.byteSize===bytes.length&&value.sha256===sha(bytes))reserved=true;}assert(reserved,'RESERVATION_BEFORE_PUT_REQUIRED');
 });
 const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://127.0.0.1');if(!await http.handle(req,res,url,decodeURIComponent(url.pathname))){res.writeHead(404);res.end();}}catch{res.destroy();}});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const client=new S3Client({region:'auto',endpoint:'http://127.0.0.1:'+server.address().port,forcePathStyle:true,credentials:{accessKeyId:'synthetic',secretAccessKey:'synthetic'},maxAttempts:1});
 try{
  async function ports(label,pointId=source.binding.pointId){const destinations=Object.fromEntries(slots.map(slot=>[slot,createRecoveryObjectDestination(client,'f'.repeat(32),'restore-close-'+label+'-'+slot.replaceAll('_','-'),slot,10000)])),header={operationId:randomUUID(),pointId,startedAt:new Date().toISOString(),destinations:Object.fromEntries(slots.map(slot=>[slot,destinations[slot].binding]))};return{destinations,journal:await recoveryObjectJournalFixture(root,header),header};}
  await assert.rejects(applyRecoveryObjects(prepared,{},signal),{stage:'preflight'});await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared.forRecoveryTools(),{},signal),{stage:'preflight'});
  const wrong=await ports('wrong',randomUUID());await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared,wrong,signal),{stage:'preflight'});assert.equal(http.requests.length,0);
  const first=source.objects[0],saved=await readFile(first.path),changed=Buffer.from(saved);changed[0]^=1;await writeFile(first.path,changed);try{await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared,await ports('tamper'),signal),{stage:'source_files'});assert.equal(http.requests.length,0);}finally{await writeFile(first.path,saved);saved.fill(0);changed.fill(0);}
  const occupied=await ports('occupied');http.seed('restore-close-occupied-supplier-document','originals/'+source.binding.businessId+'/'+randomUUID(),Buffer.from('Synthetic preexisting object'));await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared,occupied,signal),{stage:'destinations'});assert.equal(http.requests.filter(r=>r.method==='PUT').length,0);
  const lost=await ports('lost');http.lostAcknowledgement.add('restore-close-lost-supplier-document');await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared,lost,signal),{stage:'dispatch'});assert.equal(lost.journal.view().reviewRequired,true);const writes=http.requests.filter(r=>r.method==='PUT').length;assert.equal(writes,1);await assert.rejects(applyPeriodClosing168RecoveryObjects(prepared,lost,signal),{stage:'preflight'});assert.equal(http.requests.filter(r=>r.method==='PUT').length,writes);
  const good=await ports('good'),applied=(await applyPeriodClosing168RecoveryObjects(prepared,good,signal)).forRecoveryTools();assert.equal(applied.heldCandidate,'periodClosing168');assert.equal(applied.objectCount,3);assert.equal(applied.publishedCount,2);assert.equal(applied.quarantineCount,1);assert.equal(applied.runtimeActivated,false);assert.equal(applied.normalRecoveryAdmitted,false);assert.equal(applied.destinations.length,4);assert(applied.destinations.every(d=>d.verified));assert.equal(http.failures.length,0);
  const finished=JSON.parse(await readFile(join(root,'restore-objects-'+good.header.operationId,'objects-verified.json'),'utf8'));assert.equal(finished.pointId,source.binding.pointId);assert(!((await readdir(join(root,'restore-objects-'+lost.header.operationId))).includes('objects-verified.json')));
  for(const file of source.objects){const bucket='restore-close-good-'+(file.retention==='quarantine'?'quarantine':file.domain.replaceAll('_','-')),key=file.retention==='quarantine'?'quarantine/'+source.binding.pointId+'/'+file.domain+'/'+file.key:file.key,value=http.objects.get(bucket+'/'+key);assert(value);assert.equal(sha(value.body),file.sha256);}
  return{heldDestinationApplicationVerified:true,publishedObjectsApplied:2,quarantineObjectsApplied:1,allFourDestinationsVerified:true,reservationBeforeWriteVerified:true,changedSourceRefusedBeforeDispatch:true,nonemptyDestinationRefused:true,uncertainWriteFencedWithoutRetry:true,normalAndCopiedCapabilitiesRefused:true,linuxDirectoryDurabilityVerified:process.platform==='linux',liveCloudPolicyVerified:false,runtimeActivated:false,normalRecoveryAdmission:false,completeBackup:false};
 }finally{client.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
