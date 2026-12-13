import {isVolumeEdition} from '../../src/export/volume-edition.ts';
import {versionedProtocol} from './recovery-publication-vault.mjs';
import {sharedSoftwareActualCaptureFixture} from './shared-software-actual-capture.mjs';
import {createOwnerMoneyObjectRestore,verifiedOwnerMoneyPreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {applyOwnerMoneyRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';
import {verifiedOwnerMoneyRetainedArchive} from '../../src/tooling/recovery-retained-archive.ts';
import {createOwnerOpeningObjectRestore,verifiedOwnerOpeningPreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {applyOwnerOpeningRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';
import {verifiedOwnerOpeningRetainedArchive} from '../../src/tooling/recovery-retained-archive.ts';
// Real loopback SDK and age exercise; Linux uses the actual durable journal.
// Windows uses an explicit publication seam, never a durability acceptance claim.
import assert from 'node:assert/strict';
import {recoveryS3RetentionTime} from './recovery-s3-retention-time.mjs';
import {createServer} from 'node:http';
import {runLinuxRecoveryRestore,inspectLinuxObjectReservation} from './linux-recovery-restore.mjs';
import {spawn} from 'node:child_process';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,readdir,unlink,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {S3Client} from '@aws-sdk/client-s3';
import {createPrivateObjectStore} from '../../src/files/private-object-store.ts';
import {createRecoveryVault,recoveryVaultArtifactKey} from '../../src/tooling/recovery-vault.ts';
import {createRecoveryAttempt,inspectRecoveryAttempt} from '../../src/tooling/recovery-attempt.ts';
import {captureRecoveryOriginalArchive} from '../../src/tooling/recovery-original-archive.ts';
import {createRecoveryPrimaryStore} from '../../src/tooling/recovery-primary-store.ts';
import {captureRecoveryRetainedArchive,verifiedOwnerCustodyRetainedArchive,verifiedOwnerFundingRetainedArchive} from '../../src/tooling/recovery-retained-archive.ts';
import {createRecoveryDataArchive} from '../../src/tooling/recovery-data-archive.ts';
import {createRecoveryRun} from '../../src/tooling/recovery-run.ts';
import {createRecoveryCaptureController} from '../../src/tooling/recovery-capture-controller.ts';
import {createRecoveryMonitorAttempt} from '../../src/tooling/recovery-monitor.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {recoveryDistributionFixture} from './recovery-distribution-fixture.mjs';
import {recoveryConfigurationFixture} from './recovery-configuration-fixture.ts';
import {createRecoveryArtifactRestore} from '../../src/tooling/recovery-database-capture.ts';
import {createRecoveryRunRestore} from '../../src/tooling/recovery-run-restore.ts';
import {recoveryObjectDestinationHttp} from './recovery-object-destination-http.mjs';
import {createOwnerCustodyObjectRestore,verifiedOwnerCustodyPreparedObjects,createOwnerFundingObjectRestore,verifiedOwnerFundingPreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {applyOwnerCustodyRecoveryObjects,applyOwnerFundingRecoveryObjects,applyRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';
import {createRecoveryObjectDestination} from '../../src/tooling/recovery-object-destination.ts';
import {recoveryObjectJournalFixture} from './recovery-object-journal-fixture.mjs';

async function exerciseHeldObjectApplication({inventory,workspace,recipient,retainUntil,identityFile,capture,launch,client,attempt,vault,encrypt,point,primary,restoredHttp}){
 let step='capture';const money=inventory.heldCandidate==='ownerMoney',opening=inventory.heldCandidate==='ownerOpening',funding=inventory.heldCandidate==='ownerFunding',createRestore=money?createOwnerMoneyObjectRestore:opening?createOwnerOpeningObjectRestore:funding?createOwnerFundingObjectRestore:createOwnerCustodyObjectRestore,verifyPrepared=money?verifiedOwnerMoneyPreparedObjects:opening?verifiedOwnerOpeningPreparedObjects:funding?verifiedOwnerFundingPreparedObjects:verifiedOwnerCustodyPreparedObjects,applyHeld=money?applyOwnerMoneyRecoveryObjects:opening?applyOwnerOpeningRecoveryObjects:funding?applyOwnerFundingRecoveryObjects:applyOwnerCustodyRecoveryObjects,otherApply=funding?applyOwnerCustodyRecoveryObjects:applyOwnerFundingRecoveryObjects,boundary=money?'OWNER_MONEY_OBJECT_RESTORE_REVIEW_REQUIRED':opening?'OPENING_OBJECT_RESTORE_REVIEW_REQUIRED':funding?'FUNDING_OBJECT_RESTORE_REVIEW_REQUIRED':'CUSTODY_OBJECT_RESTORE_REVIEW_REQUIRED';
 try{
  const archives=[];
  for(const domain of ['expense_receipt','supplier_document','condition_photo'])archives.push(await captureRecoveryRetainedArchive({inventory,workspace,recipient,retainUntil,candidateCapture:capture},{source:createRecoveryPrimaryStore(client,'source-'+domain.replaceAll('_','-'),domain),encrypt,attempt,vault},new AbortController().signal));
  step='prepare';const restore=createRestore(launch),input={capture,archives,workspace,identityFile};
  await assert.rejects(restore({...input,archives:archives.slice(0,2)},vault,new AbortController().signal),{message:boundary});
  await assert.rejects(restore({...input,archives:archives.map(archive=>archive.forRecoveryTools())},vault,new AbortController().signal),{message:boundary});
  for(const archive of archives){(money?verifiedOwnerMoneyRetainedArchive:opening?verifiedOwnerOpeningRetainedArchive:funding?verifiedOwnerFundingRetainedArchive:verifiedOwnerCustodyRetainedArchive)(archive);assert.throws(()=>(funding?verifiedOwnerCustodyRetainedArchive:verifiedOwnerFundingRetainedArchive)(archive));}
  const prepared=await restore(input,vault,new AbortController().signal);assert.throws(()=>JSON.stringify(prepared));assert.equal(prepared.forRecoveryTools().objectCount,14);
  await assert.rejects(applyRecoveryObjects(prepared,{},new AbortController().signal),{stage:'preflight'});
  await assert.rejects(otherApply(prepared,{},new AbortController().signal),{stage:'preflight'});
  await assert.rejects(applyHeld(prepared.forRecoveryTools(),{},new AbortController().signal),{stage:'preflight'});
  const slots=['expense_receipt','supplier_document','condition_photo','quarantine'],spool=join(workspace,'object-spool-'+point.pointId);await mkdir(spool,{mode:0o700});
  const destinationsFor=prefix=>Object.fromEntries(slots.map(slot=>[slot,createRecoveryObjectDestination(client,'f'.repeat(32),'restore-'+prefix+slot.replaceAll('_','-')+'-'+point.pointId.replaceAll('-','').slice(0,12),slot,10000)]));
  const journalFor=destinations=>recoveryObjectJournalFixture(spool,{operationId:randomUUID(),pointId:point.pointId,startedAt:new Date().toISOString(),destinations:Object.fromEntries(slots.map(slot=>[slot,destinations[slot].binding]))});
  step='tamper';const first=verifyPrepared(prepared).objects.find(object=>object.retention==='published'&&object.byteSize>0);assert(first);const original=await readFile(first.path),altered=Buffer.from(original);altered[0]^=1;await writeFile(first.path,altered);
  const tamper=destinationsFor('tamper-');await assert.rejects(applyHeld(prepared,{destinations:tamper,journal:await journalFor(tamper)},new AbortController().signal),{stage:'source_files'});assert.equal(restoredHttp.requests.filter(request=>request.method==='PUT').length,0);await writeFile(first.path,original);original.fill(0);altered.fill(0);
  step='apply';const destinations=destinationsFor(''),journal=await journalFor(destinations),applied=await applyHeld(prepared,{destinations,journal},new AbortController().signal),proof=applied.forRecoveryTools();
  assert.throws(()=>JSON.stringify(applied));assert.equal(proof.objectCount,14);assert.equal(proof.publishedCount,8);assert.equal(proof.quarantineCount,6);assert.equal(proof.runtimeActivated,false);assert.equal(proof.normalRecoveryAdmitted,false);assert.equal(journal.view().reviewRequired,false);assert.equal(restoredHttp.objects.size,14);
  for(const file of verifyPrepared(prepared).objects){const slot=file.retention==='quarantine'?'quarantine':file.domain,key=slot==='quarantine'?'quarantine/'+point.pointId+'/'+file.domain+'/'+file.key:file.key,bucket='restore-'+slot.replaceAll('_','-')+'-'+point.pointId.replaceAll('-','').slice(0,12),actual=restoredHttp.objects.get(bucket+'/'+key);assert(actual);assert.deepEqual(actual.body,primary.get('/source-'+file.domain.replaceAll('_','-')+'/'+file.key));if(slot==='quarantine')assert.equal(actual.contentType,'application/octet-stream');}
  step='occupied';const reused=destinationsFor('');await assert.rejects(applyHeld(prepared,{destinations:reused,journal:await journalFor(reused)},new AbortController().signal),{stage:'destinations'});assert.equal(restoredHttp.requests.filter(request=>request.method==='PUT').length,14);
  step='uncertain';const fault=destinationsFor('fault-'),faultJournal=await journalFor(fault);await assert.rejects(applyHeld(prepared,{destinations:fault,journal:faultJournal},new AbortController().signal),{stage:'dispatch'});assert.equal(faultJournal.view().reviewRequired,true);assert.equal(restoredHttp.requests.filter(request=>request.method==='PUT'&&request.bucket.startsWith('restore-fault-')).length,1);
  return {profile:opening?'crest.held-opening-object-application-proof.v1':funding?'crest.held-funding-object-application-proof.v1':'crest.held-custody-object-application-proof.v1',pointId:point.pointId,snapshotId:inventory.snapshotId,crossFamilyArchivesAndPreparedObjectsRefused:true,samePointArchives:3,objectCount:14,publishedCount:8,quarantineCount:6,allExactDestinationBytes:true,conditionalCreateAndReadbackVerified:true,reservationBeforeWriteVerified:true,incompleteAndCopiedArchivesRefused:true,normalRecoveryRefusedCandidate:true,changedPreparedBytesRefusedBeforeDispatch:true,occupiedDestinationsRefused:true,uncertainWriteMarkedForReview:true,automaticRetry:false,quarantineRendered:false,linuxDirectoryDurabilityVerified:process.platform==='linux',productionStorageAcceptance:false,normalRecoveryAdmitted:false,runtimeActivated:false,completeBackup:false};
 }catch(error){throw Object.assign(Error('CUSTODY_OBJECT_APPLICATION_CHECK_FAILED'),{checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null});}
}

export async function exerciseRecoveryOriginalArchive({inventory,workspace,recipient,bytes,preview,encrypt,decrypt,mode,dataConfiguration,identityFile}){
 let objectApplication=null,sharedSoftware,owned;
 const retainedDomain=dataConfiguration?.retainedDomain??'expense_receipt',retainedPrefix='/source-'+retainedDomain.replaceAll('_','-')+'/',retainedPublishedCount=inventory.objects.filter(object=>object.domain===retainedDomain).length,retainedExpectedCount=retainedPublishedCount+2;
 const publishedCount=inventory.objects.length;
 const runMode=mode.startsWith('run'),distribution=runMode?await recoveryDistributionFixture(workspace,dataConfiguration?.candidate,dataConfiguration?.registeredSource===true,dataConfiguration?.sourceSchemaVersion):null,dataMode=mode.startsWith('data')||runMode,retained=new Map(),transferred=[],calls=[],point={formatVersion:1,pointId:mode==='retained-apply'?(dataConfiguration?.pointId??randomUUID()):randomUUID(),businessId:inventory.objects[0].businessId,startedAt:new Date().toISOString(),appReleaseId:distribution?.manifest.buildIdentity.appReleaseId??'a'.repeat(40),migrationRegistrySha256:dataConfiguration?.migrationRegistrySha256??'b'.repeat(64),sourceSchemaVersion:dataConfiguration?.sourceSchemaVersion??138},retainUntil=new Date(Date.now()+400*86400000).toISOString();let attempt,client,directory,reviewRequired=false,onVaultPut;
 const primary=new Map(inventory.objects.map(object=>['/source-'+object.domain.replaceAll('_','-')+'/'+object.key,Buffer.from(object.variant==='original'?bytes:preview)])),pending=inventory.stagingReservations.find(value=>value.publication==='pending'),modified=new Date('2026-11-22T00:00:00.000Z');let listings=0;const retainedMode=mode.startsWith('retained')||dataMode;
 if(retainedMode){primary.set(retainedPrefix+pending.key,Buffer.from([0,255,17,60,0]));primary.set(retainedPrefix+'originals/'+pending.businessId+'/'+pending.attachmentId,Buffer.alloc(0));}
 if(mode==='retained-apply')for(const domain of ['supplier_document','condition_photo']){const prefix='/source-'+domain.replaceAll('_','-')+'/';primary.set(prefix+pending.key,Buffer.from([0,255,17,60,0]));primary.set(prefix+'originals/'+pending.businessId+'/'+pending.attachmentId,Buffer.alloc(0));}
 if(mode==='data-missing-original')primary.delete('/source-expense-receipt/'+inventory.objects.find(object=>object.domain==='expense_receipt'&&object.variant==='original').key);
 const restoredHttp=recoveryObjectDestinationHttp(async({bucket,key,bytes,contentType})=>{const label=bucket.replace(/^restore-(?:fault-)?/,''),slot=['expense_receipt','supplier_document','condition_photo','quarantine'].find(slot=>label.startsWith(slot.replaceAll('_','-')+'-'));assert(slot);let domain=slot,sourceKey=key;if(slot==='quarantine'){const parts=key.split('/');assert.equal(parts[0],'quarantine');assert.equal(parts[1],point.pointId);domain=parts[2];sourceKey=parts.slice(3).join('/');assert.equal(contentType,'application/octet-stream');}else{assert.equal(contentType,inventory.objects.find(object=>object.domain===domain&&object.key===key)?.contentType);}assert.deepEqual(bytes,primary.get('/source-'+domain.replaceAll('_','-')+'/'+sourceKey));const binding=createHash('sha256').update('crest.restore.destination.v1\0'+'f'.repeat(32)+'\0'+bucket).digest('hex');let reserved=false;if(process.env.CREST_TEST_LINUX_RESTORE_IMAGE&&mode!=='retained-apply'){reserved=await inspectLinuxObjectReservation(point.pointId,{binding,key,byteSize:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}else{const spool=join(workspace,'object-spool-'+point.pointId),entries=await readdir(spool,{recursive:true});for(const path of entries.filter(path=>path.endsWith('.reserved.json'))){const value=JSON.parse(await readFile(join(spool,path),'utf8'));if(value.binding===binding&&value.key===key&&value.byteSize===bytes.length&&value.sha256===createHash('sha256').update(bytes).digest('hex'))reserved=true;}}assert(reserved,'RESERVATION_MUST_EXIST_BEFORE_OBJECT_PUT');if(bucket.startsWith('restore-fault-'))restoredHttp.lostAcknowledgement.add(bucket);});
 const versioned=versionedProtocol(retained);
 const operational=isVolumeEdition(point.sourceSchemaVersion)&&process.env.CREST_TEST_SHARED_SOFTWARE_RUN==='1'&&mode==='run';
 const receipts=[];
 let verifiedCatalog;
 const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://127.0.0.1'),path=decodeURIComponent(url.pathname);calls.push({method:req.method,path,version:url.searchParams.get('versionId')});assert(req.headers.authorization?.startsWith('AWS4-HMAC-SHA256 '));
  if(await restoredHttp.handle(req,res,url,path))return;
  if(path.startsWith('/source-')){
   assert.equal(req.method,'GET');if(url.searchParams.get('list-type')==='2'){listings++;const prefix='/'+path.split('/')[1]+'/',entries=[...primary].filter(([key])=>key.startsWith(prefix)).sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b)));res.writeHead(200,{'content-type':'application/xml'});res.end(`<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IsTruncated>false</IsTruncated><KeyCount>${entries.length}</KeyCount>${entries.map(([key,body],index)=>`<Contents><Key>${key.slice(prefix.length)}</Key><Size>${body.length}</Size><ETag>"${mode==='retained-drift'&&listings>1&&index===0?'changed':createHash('md5').update(body).digest('hex')}"</ETag><LastModified>${modified.toISOString()}</LastModified></Contents>`).join('')}</ListBucketResult>`);return;}
   const object=inventory.objects.find(value=>path==='/source-'+value.domain.replaceAll('_','-')+'/'+value.key),value=primary.get(path);if(!value){res.writeHead(404);res.end();return;}const body=Buffer.from(value),etag='"'+createHash('md5').update(body).digest('hex')+'"';if(retainedMode)assert.equal(req.headers['if-match'],etag);if(mode==='corrupt')body[0]^=1;res.writeHead(200,{'content-type':object?.contentType??'application/octet-stream','content-length':body.length,etag,'last-modified':modified.toUTCString()});res.end(body);return;
  }
  assert(path.startsWith('/crest-test-vault/'));const key=path.slice('/crest-test-vault/'.length);
  if(operational&&(url.searchParams.has('versions')||key.endsWith('.json')||req.method==='HEAD'))return await versioned(req,res,url,key);
  if(req.method==='PUT'){assert(!retained.has(key));const chunks=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));const body=Buffer.concat(chunks);assert.equal(req.headers['content-md5'],createHash('md5').update(body).digest('base64'));assert.equal(req.headers['x-amz-object-lock-mode'],'COMPLIANCE');const lockedUntil=recoveryS3RetentionTime(req.headers['x-amz-object-lock-retain-until-date']);if(dataMode)assert(Date.parse(lockedUntil)>=Date.parse(point.startedAt)+7*86400000);else assert.equal(lockedUntil,retainUntil);const version='synthetic-version-'+randomUUID();retained.set(key,{body,version,retainUntil:lockedUntil});if(onVaultPut)await onVaultPut(retained.size);if(mode==='lost-write'){req.socket.destroy();return;}res.writeHead(200,{'x-amz-version-id':version});res.end();return;}
  const item=retained.get(key);assert(item);assert.equal(url.searchParams.get('versionId'),item.version);if(url.searchParams.has('retention')){res.writeHead(200,{'content-type':'application/xml'});res.end(`<Retention xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Mode>COMPLIANCE</Mode><RetainUntilDate>${item.retainUntil}</RetainUntilDate></Retention>`);return;}
  res.writeHead(200,{'content-type':'application/octet-stream','content-length':item.body.length,'x-amz-version-id':item.version});res.end(item.body);
 }catch{res.destroy();}});
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));client=new S3Client({region:'auto',endpoint:`http://127.0.0.1:${server.address().port}`,forcePathStyle:true,maxAttempts:1,credentials:{accessKeyId:randomBytes(16).toString('hex'),secretAccessKey:randomBytes(32).toString('hex')},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
  const vault=createRecoveryVault(client,'crest-test-vault',distribution?.imageKind==='actual'?120000:10000),stores=Object.fromEntries(['expense_receipt','supplier_document','condition_photo'].map(domain=>[domain,createPrivateObjectStore(client,'source-'+domain.replaceAll('_','-'))]));
  if(process.platform==='linux'){directory=await mkdtemp(join(workspace,'journal-'));attempt=await createRecoveryAttempt(directory,point);}else attempt={view:()=>({header:point,artifacts:receipts,reviewRequired,completeBackup:false}),async publish(reserved,path,vault,signal){try{const artifact=await vault.publishEncryptedFile({key:recoveryVaultArtifactKey(point.pointId,reserved.artifactId),path,retainUntil:reserved.retainUntil},signal);receipts.push({state:'verified',reservation:reserved,artifact});return artifact;}catch(error){reviewRequired=true;throw error;}}};
  const capture=()=>captureRecoveryOriginalArchive({inventory,workspace,recipient,retainUntil,...(dataConfiguration?.candidateCapture?{candidateCapture:dataConfiguration.candidateCapture}:{})},{readSource:async(object,signal)=>{const value=await stores[object.domain].readVerifiedCandidate(object,signal);transferred.push(value);return value;},encrypt,attempt,vault},new AbortController().signal);
  if(dataMode){
   const sources=Object.fromEntries(['expense_receipt','supplier_document','condition_photo'].map(domain=>[domain,createRecoveryPrimaryStore(client,'source-'+domain.replaceAll('_','-'),domain)]));if(mode==='data-missing-store')delete sources.supplier_document;
   owned=await dataConfiguration.createReader();const run=createRecoveryDataArchive(dataConfiguration.launch),input={client:owned,businessId:point.businessId,expectedAppReleaseId:point.appReleaseId,migrationRegistrySha256:point.migrationRegistrySha256,migrations:dataConfiguration.migrations,database:{environment:'test',connectionString:dataConfiguration.connectionString,rootCertificate:null,workspace,recipient},retainUntil:new Date(Date.parse(point.startedAt)+7*86400000).toISOString()};
   if(runMode){
    const configuration=recoveryConfigurationFixture({businessId:point.businessId,appReleaseId:point.appReleaseId,migrationRegistrySha256:point.migrationRegistrySha256,sourceSchemaVersion:point.sourceSchemaVersion,referenceDirectoryId:randomUUID()}),pid=(await owned.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;let lockChecked=false;
    onVaultPut=async count=>{
     if(count===publishedCount+5&&mode==='run-changed-image')await writeFile(distribution.imagePath,Buffer.from('Changed image fixture.\n'));
     if(count!==publishedCount+6)return;if(mode==='run-lease-loss'){await dataConfiguration.terminateReader(pid);}else{const competitor=await dataConfiguration.createReader();await assert.rejects(withRecoveryBackupLease(competitor,point.businessId,new AbortController().signal,async()=>{throw Error('BUSINESS_LEASE_MUST_REMAIN_HELD');}),{message:'RECOVERY_BACKUP_LEASE_REVIEW_REQUIRED'});lockChecked=true;}
    };
    const capture=async()=>{
     if(operational) input.retainUntil=(await import('./recovery-publication-bridge178.mjs')).publicationHold178(point.startedAt);
     if(process.env.CREST_TEST_SHARED_SOFTWARE_RUN==='1')sharedSoftware=await sharedSoftwareActualCaptureFixture({workspace,client,vault,header:point,referenceDirectoryId:configuration.target.referenceDirectoryId,distribution,recipient,retainUntil:input.retainUntil,createReader:dataConfiguration.createReader,launch:dataConfiguration.launch,countWrites:()=>calls.filter(call=>call.method==='PUT'&&call.path.startsWith('/crest-test-vault/')).length});
     const execute=createRecoveryRun(dataConfiguration.launch,sharedSoftware?.distribute),request={...input,distribution,configuration:{source:configuration.source,expected:configuration.target}},ports={sources,attempt,vault},signal=new AbortController().signal;
     if(operational){
       const publication=await (await import('./recovery-publication-bridge178.mjs')).publishFixture178({
         point,admin:dataConfiguration.admin,configuration,distribution,recipient,software:sharedSoftware,client,vault,signal});
       assert.equal(publication.retention,request.retainUntil);
       const result=await execute(request,{...ports,...publication.ports},signal);
       verifiedCatalog=await publication.confirm();
       return result;
     }
     if(process.platform!=='linux'||mode!=='run')return execute(request,ports,signal);
     const signals=[],monitor=createRecoveryMonitorAttempt('https://hc-ping.com/'+randomUUID(),{runId:point.pointId,startedAt:point.startedAt},async(url,options)=>{signals.push({url:String(url),body:JSON.parse(options.body)});return new Response('OK',{status:200});});
     let controlled;
     try{controlled=(await createRecoveryCaptureController(execute)({request,ports,recordDirectory:directory,monitor},signal)).forRecoveryTools();}
     catch(error){const view=attempt.view();console.error(JSON.stringify({profile:'crest.synthetic-recovery-capture-failure.v1',stage:['binding','journal','capture','candidate_record','failure_record','cleanup'].includes(error?.stage)?error.stage:'unknown',verifiedArtifactCount:view.artifacts.filter(item=>item.state==='verified').length,uncertainArtifactCount:view.artifacts.filter(item=>item.state!=='verified').length,reviewRequired:view.reviewRequired}));throw error;}
     assert.equal(controlled.state,'candidate_review_required');assert.equal(controlled.completeBackup,false);assert.equal(controlled.startAcknowledged,true);assert.equal(controlled.failureAcknowledged,true);assert.equal(signals.length,2);assert(signals[0].url.includes('/start?'));assert(signals[1].url.includes('/fail?'));assert.equal(signals[1].body.category,'recovery_review');
     const finish=JSON.parse(await readFile(join(directory,'run-'+point.pointId,'finished.json'),'utf8'));assert.equal(finish.state,'candidate_review_required');assert.equal(finish.completeBackup,false);assert.deepEqual(finish.manifest,controlled.candidate.forRecoveryTools().manifest);return controlled.candidate;
    };
    if(mode!=='run'){await assert.rejects(capture(),{message:'RECOVERY_RUN_REVIEW_REQUIRED'});assert.equal(retained.size,mode==='run-changed-image'?publishedCount+5:publishedCount+6);if(mode==='run-lease-loss')assert.equal(attempt.view().reviewRequired,true);}else{
     const result=await capture();assert.throws(()=>JSON.stringify(result));const proof=result.forRecoveryTools();assert.equal(proof.completeBackup,false);assert.equal(lockChecked,true);assert.equal(retained.size,(verifiedCatalog?2:0)+publishedCount+5+Math.ceil(distribution.manifest.sourceArchive.byteSize/distribution.partByteSize)+Math.ceil(distribution.manifest.imageArchive.byteSize/distribution.partByteSize)+(distribution.fileWorker?Math.ceil(distribution.fileWorker.manifest.sourceArchive.byteSize/distribution.partByteSize)+Math.ceil(distribution.fileWorker.manifest.archive.byteSize/distribution.partByteSize):0)+3);const index=JSON.parse((await decrypt(retained.get(proof.manifest.key).body)).toString('utf8'));assert.equal(index.profile,sharedSoftware?'crest.private-recovery-run-candidate.v2':'crest.private-recovery-run-candidate.v1');if(sharedSoftware)assert.equal(index.application.profile,'crest.shared-release-reference.v1');const applicationDistribution=sharedSoftware?index.application.software.distribution:index.application;assert.equal(index.completeBackup,false);assert.equal(index.data.snapshotId,proof.snapshotId);assert.equal(index.header.pointId,proof.pointId);assert.equal(index.requiredAcceptance.length,5);assert.equal(index.application.pointId,proof.pointId);assert.equal(index.configuration.pointId,proof.pointId);assert.equal(index.data.publishedObjectCount,publishedCount);assert.equal(index.data.quarantineObjectCount,2);
     const application=JSON.parse((await decrypt(retained.get(applicationDistribution.manifest.key).body)).toString('utf8')),settings=JSON.parse((await decrypt(retained.get(index.configuration.artifact.key).body)).toString('utf8')),data=JSON.parse((await decrypt(retained.get(index.data.manifest.key).body)).toString('utf8'));assert.deepEqual(application.buildManifest,distribution.manifest);assert.deepEqual(settings,configuration.recipe);assert.equal(data.snapshot.id,proof.snapshotId);assert.equal(data.financialSummary.debitCents,dataConfiguration.expectedJournalDebitCents??'51250');for(const receipt of [index.data.manifest,index.configuration.artifact,proof.manifest])assert.equal(retained.get(receipt.key).retainUntil,index.retention.data);if(sharedSoftware)assert(Date.parse(retained.get(applicationDistribution.manifest.key).retainUntil)>=Date.parse(index.retention.data));else assert.equal(retained.get(applicationDistribution.manifest.key).retainUntil,index.retention.data);
     // This fixture fits in one authenticated database part. The full recovery
     // command below independently assembles the versioned archive.
     const volume=isVolumeEdition(point.sourceSchemaVersion);
     if(volume){assert.equal(data.database.parts.length,1);assert.deepEqual(data.database.parts[0].plaintext,data.database.plaintext);}
     const recovered=(await createRecoveryArtifactRestore(dataConfiguration.launch)({kind:'database',artifact:volume?data.database.parts[0].artifact:data.database.artifact,plaintext:data.database.plaintext,workspace,identityFile},vault,new AbortController().signal)).forRecoveryTools(),dump=await readFile(recovered.path);assert.equal(dump.subarray(0,5).toString(),'PGDMP');assert.equal(createHash('sha256').update(dump).digest('hex'),data.database.plaintext.sha256);assert.equal(recovered.applied,false);assert.equal(recovered.rendered,false);dump.fill(0);
     // Earlier cataloged restores and current volume editions use the registered path.
     const registeredRestore =
       volume ||
       [
         152, 153, 154, 155, 156, 157, 161, 162, 163, 164, 165, 166, 167, 170, 171, 172, 173, 176, 177,
       ].includes(point.sourceSchemaVersion);
     const restoreExpected = { pointId: point.pointId, ...configuration.target },
       credentials = await client.config.credentials(),
       profilePath = join(workspace, randomUUID() + '.restore-input.json'),
       output = join(workspace, randomUUID() + '.restore-output.json'),
       env = { CREST_ENV: 'test' };
     for (const name of ['PATH', 'SystemRoot', 'WINDIR'])
       if (process.env[name]) env[name] = process.env[name];
     await writeFile(
       profilePath,
       JSON.stringify({
         endpoint: `http://127.0.0.1:${server.address().port}`,
         credentials: { accessKeyId: credentials.accessKeyId, secretAccessKey: credentials.secretAccessKey },
         age: dataConfiguration.age,
         destination: await dataConfiguration.createRestoreDestination(),
         registrySource: dataConfiguration.registrySource,
         candidateSource: JSON.stringify(proof),
         verifiedCatalog,
         expected: restoreExpected,
         workspace,
         identityFile,
         output,
         ...(sharedSoftware ? { sharedSoftware: sharedSoftware.publicRecovery } : {}),
         fileWorker: Boolean(distribution.fileWorker),
         actualImage: distribution.imageKind === 'actual',
         expectedEventCount: dataConfiguration.expectedEventCount ?? 5,
         expectedBusinessCount: dataConfiguration.expectedBusinessCount ?? 2,
         expectedSessionCount: dataConfiguration.expectedSessionCount ?? 2,
         expectedCountRecords: dataConfiguration.expectedCountRecords ?? 0,
       }),
       { flag: 'wx', mode: 0o600 },
     );
     const requests = calls.filter(
       (call) => call.method === 'PUT' && call.path.startsWith('/crest-test-vault/'),
     ).length;
     let status,
       diagnostic = '';
     if (process.env.CREST_TEST_LINUX_RESTORE_IMAGE) {
       ({ status, diagnostic } = await runLinuxRecoveryRestore(profilePath));
     } else {
       const child = spawn(
         process.execPath,
         ['--conditions=react-server', 'tests/support/restore-coordinated-run.mjs', profilePath],
         { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
       );
       for (const stream of [child.stdout, child.stderr])
         stream.on('data', (chunk) => {
           diagnostic += chunk;
           if (diagnostic.length > 32768) child.kill('SIGKILL');
         });
       status = await new Promise((resolve, reject) => {
         child.once('error', reject);
         child.once('close', resolve);
       });
     }
     assert.equal(status, 0, diagnostic);
     const restored = JSON.parse(await readFile(output, 'utf8')),
       prepared = restored.prepared;
     if (process.env.CREST_TEST_LINUX_RESTORE_IMAGE) {
       assert.equal(restored.linuxExecution.actualDurableFenceJournal, true);
       assert.equal(restored.linuxExecution.dockerSocketExposed, false);
       assert.equal(restored.fenceJournal.databaseCommitAcknowledged, true);
     }
     if (distribution.imageKind === 'actual') {
       assert.equal(restored.imageIdentityVerification.compiledAndFileIdentityVerified, true);
       assert.equal(restored.imageIdentityVerification.archiveAuthenticated, true);
       assert.equal(restored.imageIdentityVerification.imageId, distribution.manifest.containerImageId);
       assert.equal(
         restored.imageIdentityVerification.archiveSha256,
         distribution.manifest.imageArchive.sha256,
       );
       assert.equal(restored.imageIdentityVerification.runtimeActivated, false);
     }
     assert.equal(restored.isolatedDatabaseApplied, true);
     assert.equal(
       restored.financialPostingComparison.checkedEventCount,
       dataConfiguration.expectedEventCount ?? 5,
     );
     assert.equal(restored.financialPostingComparison.canonicalPostingRulesVerified, true);
     assert.equal(restored.financialPostingComparison.fullBusinessReconciliationVerified, false);
     assert.equal(restored.financialPostingComparison.canonicalSchemaCatalogVerified, true);
     assert.equal(
       restored.accountControlsComparison.checkedBusinessCount,
       dataConfiguration.expectedBusinessCount ?? 2,
     );
     assert.equal(restored.accountControlsComparison.canonicalPostedAccountControlsVerified, true);
     assert.equal(restored.authenticatedApplicationCapabilityVerified, true);
     if (registeredRestore) {
       assert.equal(restored.normalRegisteredRecoveryPathVerified, true);
       assert.equal(restored.localWriteFence.localSessionsInvalidated, true);
       assert.equal(restored.localWriteFence.businessWritesDisabled, true);
       assert.equal(restored.localWriteFence.securityAndRecoveryEpochsRotated, true);
       if (distribution.imageKind === 'actual') {
         assert.equal(restored.actualImageRestored, true);
         assert.equal(restored.applicationImageNotActivated, true);
       } else assert.equal(restored.syntheticImageNotActivated, true);
     } else {
       assert.equal(restored.refusedChangedReceivable, true);
       assert.equal(restored.refusedUnexpectedSchemaObject, true);
       assert.equal(restored.refusedChangedPolicy, true);
       assert.equal(restored.refusedDisabledInternalTrigger, true);
       assert.equal(restored.refusedMissingSourceEvent, true);
       assert.equal(restored.refusedChangedRoutine, true);
       assert.equal(restored.refusedChangedFinancialSource, true);
       assert.equal(restored.refusedWrongRegistry, true);
       assert.equal(restored.refusedChangedContents, true);
     }
     assert.equal(restored.databaseComparison.exactTableContentsVerified, true);
     assert.equal(restored.databaseComparison.exactFinancialComparisonsVerified, true);
     assert.equal(restored.databaseComparison.originalInventoryVerified, true);
     assert.equal(restored.databaseComparison.runtimeActivated, false);
     assert.equal(prepared.filesVerified, true);
     if (distribution.fileWorker) {
       assert.equal(restored.fileWorkerRecoveryVerification.archivesAuthenticated, true);
       assert.equal(restored.fileWorkerRecoveryVerification.compiledAndFileIdentityVerified, true);
       assert.equal(restored.fileWorkerRecoveryVerification.workerBuildReceiptVerified, true);
       assert.equal(restored.fileWorkerRecoveryVerification.actualIsolatedDecoderRemoved, true);
       assert.equal(restored.fileWorkerRecoveryVerification.runtimeActivated, false);
       assert.equal(prepared.files.filter((item) => item.kind === 'file_worker_source').length, 1);
       assert.equal(prepared.files.filter((item) => item.kind === 'file_worker_image').length, 1);
     }
     assert.equal(prepared.completeBackup, false);
     assert.equal(prepared.databaseApplied, false);
     assert.equal(prepared.configurationResolved, false);
     assert.equal(prepared.applicationLoaded, false);
     assert.deepEqual(prepared.binding, restoreExpected);
     assert.equal(prepared.files.filter((item) => item.kind === 'original').length, publishedCount);
     assert.equal(prepared.files.filter((item) => item.kind === 'quarantine').length, 2);
     assert.equal(prepared.files.filter((item) => item.kind === 'source').length, 1);
     assert.equal(prepared.files.filter((item) => item.kind === 'image').length, 1);
     assert.equal(
       calls.filter((call) => call.method === 'PUT' && call.path.startsWith('/crest-test-vault/')).length,
       requests,
     );
     if (dataConfiguration.expectedCountRecords) {
       assert.equal(restored.countRecovery.records, dataConfiguration.expectedCountRecords);
       assert.equal(restored.localWriteFence.localSessionsInvalidated, true);
       assert.equal(restored.localWriteFence.businessWritesDisabled, true);
       assert.equal(restored.localWriteFence.securityAndRecoveryEpochsRotated, true);
       assert.equal(restored.localWriteFence.reopenAuthorized, false);
       assert.equal(restored.localWriteFence.providerSessionsRevoked, false);
     }
     assert.equal(restored.objectRestoration.objectCount, publishedCount + 2);
     assert.equal(restored.objectRestoration.publishedCount, publishedCount);
     assert.equal(restored.objectRestoration.quarantineCount, 2);
     assert.equal(restored.refusedExistingDestinations, true);
     assert.equal(restored.uncertainObjectWriteRetained, true);
     if (registeredRestore)
       objectApplication = { ...restored, pointId: point.pointId, snapshotId: proof.snapshotId };
     assert.equal(
       restoredHttp.requests.filter(
         (call) => call.method === 'PUT' && call.bucket.startsWith('restore-fault-'),
       ).length,
       1,
     );
     assert.equal(restoredHttp.objects.size, publishedCount + 3);
     assert.equal((await readFile(prepared.databasePath)).subarray(0, 5).toString(), 'PGDMP');
     for (const item of prepared.files.filter((item) => item.source)) {
       assert.deepEqual(
         await readFile(join(prepared.directory, item.file)),
         primary.get('/source-' + item.source.domain.replaceAll('_', '-') + '/' + item.source.key),
       );
     }
     const existing=(await readdir(workspace)).sort(),bad={...proof,manifestPlaintext:{...proof.manifestPlaintext,sha256:'0'.repeat(64)}};await assert.rejects(createRecoveryRunRestore(dataConfiguration.launch)({candidateSource:JSON.stringify(bad),expected:restoreExpected,workspace,identityFile},vault,new AbortController().signal),{message:'RECOVERY_RUN_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),existing);
     const mixed=structuredClone(index);mixed.data.snapshotId='00000000-00000000-0';const sealed=(await encrypt({workspace,recipient,bytes:Buffer.from(JSON.stringify(mixed)+'\n')},new AbortController().signal)).forRecoveryTools(),mixedArtifact=await attempt.publish({artifactId:randomUUID(),purpose:'manifest',byteSize:sealed.ciphertext.byteSize,sha256:sealed.ciphertext.sha256,retainUntil:index.retention.data},sealed.path,vault,new AbortController().signal);await unlink(sealed.path);const baseline=(await readdir(workspace)).sort(),getCount=calls.filter(call=>call.method==='GET').length;await assert.rejects(createRecoveryRunRestore(dataConfiguration.launch)({candidateSource:JSON.stringify({...proof,manifest:mixedArtifact,manifestPlaintext:sealed.plaintext}),expected:restoreExpected,workspace,identityFile},vault,new AbortController().signal),{message:'RECOVERY_RUN_RESTORE_REVIEW_REQUIRED',stage:'indexes'});assert.equal(calls.filter(call=>call.method==='GET').length,getCount+2);assert.deepEqual((await readdir(workspace)).sort(),baseline);
    }
    onVaultPut=undefined;const after=await dataConfiguration.createReader();await withRecoveryBackupLease(after,point.businessId,new AbortController().signal,lease=>lease.assertHeld());
   }else if(mode!=='data'){await assert.rejects(run(input,{sources,attempt,vault},new AbortController().signal),{message:'RECOVERY_DATA_ARCHIVE_REVIEW_REQUIRED',stage:mode==='data-missing-store'?'preflight':'retained_stores'});assert.equal(retained.size,mode==='data-missing-store'?0:2);if(mode==='data-missing-store')assert.equal(calls.length,0);}else{
    const result=await run(input,{sources,attempt,vault},new AbortController().signal);assert.throws(()=>JSON.stringify(result));const proof=result.forRecoveryTools();assert.equal(proof.completeBackup,false);assert.equal(proof.publishedObjectCount,publishedCount);assert.equal(proof.quarantineObjectCount,2);assert.equal(retained.size,publishedCount+5);assert.equal(listings,6);
    const index=JSON.parse((await decrypt(retained.get(proof.manifest.key).body)).toString('utf8'));assert.equal(index.profile,isVolumeEdition(point.sourceSchemaVersion)?'crest.private-business-data-archive.v2':'crest.private-business-data-archive.v1');assert.equal(index.snapshot.id,proof.snapshotId);assert.equal(index.completeBackup,false);assert.equal(index.primaryAtomicSnapshot,false);assert.equal(index.financialSummary.journalBalanced,true);assert.equal(index.financialSummary.debitCents,dataConfiguration.expectedJournalDebitCents??'51250');assert.equal(index.financialSummary.creditCents,dataConfiguration.expectedJournalDebitCents??'51250');assert.equal(index.pendingAttachmentCount,inventory.pendingCount);assert.deepEqual(index.sources.map(source=>source.domain),['expense_receipt','supplier_document','condition_photo']);assert.equal(index.retention.requested,input.retainUntil);assert(Date.parse(index.retention.data)>=Date.parse(point.startedAt)+8*86400000);assert(Date.parse(index.retention.originals)>=Date.parse(point.startedAt)+401*86400000);
    const metadata=JSON.parse((await decrypt(retained.get(index.metadata.artifact.key).body)).toString('utf8'));assert.equal(metadata.profile,'crest.private-database-recovery-metadata.v2');for(const field of ['databaseInventory','originalInventory','financialControls'])assert.equal(metadata[field].snapshotId,index.snapshot.id);assert.equal(metadata.financialControls.journalDebitCents,dataConfiguration.expectedJournalDebitCents??'51250');const dump=await decrypt(retained.get(isVolumeEdition(point.sourceSchemaVersion)?index.database.parts[0].artifact.key:index.database.artifact.key).body);assert.equal(dump.subarray(0,5).toString(),'PGDMP');assert.equal(createHash('sha256').update(dump).digest('hex'),index.database.plaintext.sha256);dump.fill(0);
    for(const source of index.sources){assert.equal(source.snapshotId,index.snapshot.id);for(const entry of source.entries){assert.equal(entry.artifact.retainUntil,index.retention.originals);const plain=await decrypt(retained.get(entry.artifact.key).body);try{assert.deepEqual(plain,primary.get('/source-'+source.domain.replaceAll('_','-')+'/'+entry.source.key));}finally{plain.fill(0);}}}
   }await assert.rejects(owned.query('SELECT 1'));
  }else if(mode==='retained-apply'){
   objectApplication=await exerciseHeldObjectApplication({inventory,workspace,recipient,retainUntil,identityFile,capture:dataConfiguration.candidateCapture,launch:dataConfiguration.launch,client,attempt,vault,encrypt,point,primary,restoredHttp});
  }else if(retainedMode){
   const source=createRecoveryPrimaryStore(client,'source-'+retainedDomain.replaceAll('_','-'),retainedDomain),captureRetained=()=>captureRecoveryRetainedArchive({inventory,workspace,recipient,retainUntil,...(dataConfiguration?.candidateCapture?{candidateCapture:dataConfiguration.candidateCapture}:{})},{source,encrypt,attempt,vault},new AbortController().signal);
   if(mode==='retained-drift'){await assert.rejects(captureRetained(),{message:'RECOVERY_RETAINED_ARCHIVE_REVIEW_REQUIRED'});assert.equal(retained.size,retainedExpectedCount);assert.equal(attempt.view().reviewRequired,false);}else{
    const result=await captureRetained();assert.throws(()=>JSON.stringify(result));const evidence=result.forRecoveryTools();assert.equal(evidence.entries.length,retainedExpectedCount);assert.equal(evidence.publishedCount,retainedPublishedCount);assert.equal(evidence.quarantineCount,2);assert.equal(evidence.quarantineRendered,false);assert.equal(evidence.primaryAtomicSnapshot,false);assert.equal(evidence.completeBackup,false);assert.equal(evidence.stability.verification,'two-matching-listings');assert.equal(retained.size,retainedExpectedCount);
    for(const entry of evidence.entries){assert.equal(entry.source.versionId,null);const path=join(workspace,randomUUID()+'.retained.age');await vault.retrieveEncryptedFile(entry.artifact,path,new AbortController().signal);const plain=await decrypt(await readFile(path));try{assert.deepEqual(plain,primary.get(retainedPrefix+entry.source.key));assert.equal(createHash('sha256').update(plain).digest('hex'),entry.source.sha256);if(entry.retention==='quarantine')assert.equal(entry.publishedSource,null);}finally{plain.fill(0);}if(dataConfiguration?.restorePublishedFiles){const recovered=(await createRecoveryArtifactRestore(dataConfiguration.launch)({kind:entry.retention==='quarantine'?'quarantine':'original',artifact:entry.artifact,plaintext:{byteSize:entry.source.byteSize,sha256:entry.source.sha256},workspace,identityFile},vault,new AbortController().signal)).forRecoveryTools();assert.equal(recovered.authenticated,true);assert.equal(recovered.rendered,false);const restored=await readFile(recovered.path);try{assert.deepEqual(restored,primary.get(retainedPrefix+entry.source.key));}finally{restored.fill(0);await unlink(recovered.path);}}}
    objectApplication={profile:'crest.synthetic-retained-archive-roundtrip.v1',domain:evidence.domain,publishedCount:evidence.publishedCount,quarantineCount:evidence.quarantineCount,artifactCount:evidence.entries.length,twoMatchingListings:true,allArtifactBytesRestored:dataConfiguration?.restorePublishedFiles===true,quarantineRendered:false,normalRecoveryAdmitted:evidence.normalRecoveryAdmitted??true,heldCandidate:evidence.heldCandidate??null,completeBackup:false};
   }assert.equal(listings,2);
  }else if(mode==='normal'){
   const result=await capture();assert.throws(()=>JSON.stringify(result));const evidence=result.forRecoveryTools();assert.equal(evidence.entries.length,inventory.objects.length);assert.equal(evidence.completeBackup,false);assert.equal(evidence.stagingBytesIncluded,false);assert.equal(evidence.retainedUnpublishedCandidatesIncluded,false);assert.equal(retained.size,inventory.objects.length);
   for(const entry of evidence.entries){const path=join(workspace,randomUUID()+'.retrieved.age');await vault.retrieveEncryptedFile(entry.artifact,path,new AbortController().signal);const plain=await decrypt(await readFile(path));try{assert.deepEqual(plain,entry.object.variant==='original'?bytes:preview);assert.equal(createHash('sha256').update(plain).digest('hex'),entry.object.sha256);}finally{plain.fill(0);}if(dataConfiguration?.restorePublishedFiles){const recovered=(await createRecoveryArtifactRestore(dataConfiguration.launch)({kind:'original',artifact:entry.artifact,plaintext:{byteSize:entry.object.byteSize,sha256:entry.object.sha256},workspace,identityFile},vault,new AbortController().signal)).forRecoveryTools();assert.equal(recovered.authenticated,true);assert.equal(recovered.applied,false);const restored=await readFile(recovered.path);try{assert.deepEqual(restored,entry.object.variant==='original'?bytes:preview);}finally{restored.fill(0);await unlink(recovered.path);}}}
   assert.equal(attempt.view().reviewRequired,false);assert(transferred.every(value=>value.every(byte=>byte===0)));objectApplication={profile:'crest.synthetic-published-archive-roundtrip.v1',publishedCount:evidence.publishedObjectCount,allArtifactBytesRestored:dataConfiguration?.restorePublishedFiles===true,sourceBuffersCleared:true,normalRecoveryAdmitted:evidence.normalRecoveryAdmitted??true,heldCandidate:evidence.heldCandidate??null,completeBackup:false};
  }else{
   await assert.rejects(capture(),{message:'RECOVERY_ORIGINAL_ARCHIVE_REVIEW_REQUIRED'});assert.equal(retained.size,mode==='corrupt'?0:1);assert.equal(calls.filter(call=>call.method==='PUT').length,mode==='corrupt'?0:1);assert.equal(attempt.view().reviewRequired,mode==='lost-write');if(mode==='lost-write')assert(transferred.every(value=>value.every(byte=>byte===0)));
  }
  assert.deepEqual(restoredHttp.failures,[]);if(directory){const journal=inspectRecoveryAttempt(await readFile(join(directory,point.pointId+'.jsonl'),'utf8'));assert.equal(journal.reviewRequired,mode==='lost-write'||mode==='run-lease-loss');assert.equal(journal.completeBackup,false);}
  return objectApplication;
 }finally{await owned?.end().catch(()=>{});await attempt?.close?.();client?.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(()=>resolve()));}
}
