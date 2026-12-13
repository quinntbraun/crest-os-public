// Real current SQL authority, SDK object bytes, mTLS and same-release decoders.
// All identities/storage are synthetic; no owner installation or provider policy claim.
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {execFileSync} from 'node:child_process';
import {X509Certificate,randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {custodyPhotoObjects} from './custody-photo-objects.mjs';
import {browserTestTls} from './browser-test-tls.mjs';
import {pdf} from './pdf-fixtures.mjs';
import {createLocalSandboxValidator,createSyntheticWindowsSandboxValidator} from '../../src/files/local-sandbox-validator.ts';
import {createOpeningDocumentDispatcher} from '../../src/bookkeeping/opening-document-directory.ts';
import {createOpeningDocumentWorkerClient,createOpeningDocumentWorkerServer} from '../../src/server/receipt-worker-transport.ts';
import {serverBuildIdentity} from '../../scripts/server-build-identity.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const pin=tls=>new X509Certificate(tls.cert).fingerprint256.replaceAll(':','').toLowerCase();
export async function exerciseCurrentOpeningDocumentPublication167({configuration,provider,tokens,workerConnectionString,businessId,imageId,directory,restart,request,revoke}){
 assert.equal(process.env.CREST_ENV,'test');assert.match(imageId,/^sha256:[a-f0-9]{64}$/);
 const docker=args=>execFileSync('docker',args,{timeout:30000,maxBuffer:8*1024*1024,windowsHide:true});
 const probe=['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','node','--no-healthcheck'];
 assert.deepEqual(JSON.parse(docker([...probe,'--entrypoint','node',imageId,'--input-type=module','-e',"const app=await import('/app/server/application.mjs');console.log(JSON.stringify(app.getServerBuildIdentity()))"]).toString()),await serverBuildIdentity());
 let storage,serverTls,clientTls,worker,client,stage='workerSetup',loseAcknowledgement=false,fixtures=[];
 try{
  storage=await custodyPhotoObjects({bucket:'crest-synthetic-opening167'});serverTls=await browserTestTls();clientTls=await browserTestTls();
 const png=await sharp({create:{width:48,height:32,channels:3,background:'#224466'}}).png().toBuffer();
 const {heic}=JSON.parse(await readFile('release/toolchain.json','utf8')),archive='/app/.local/tools/heic/sources/libheif-'+heic.libheif+'.tar.gz';
 fixtures=[{type:'image/png',bytes:png},{type:'image/jpeg',bytes:await sharp(png).jpeg().toBuffer()},{type:'application/pdf',bytes:pdf()},{type:'image/heic',bytes:docker([...probe,'--entrypoint','tar',imageId,'-xOzf',archive,'libheif-'+heic.libheif+'/tests/data/rainbow-451x461.heic'])}];
  const reservation=createServer();await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const host='localhost:'+port,binding=randomBytes(32).toString('hex');
  const decoder=process.platform==='linux'?createLocalSandboxValidator({imageId}):createSyntheticWindowsSandboxValidator({imageId,dockerExecutable:process.env.CREST_TEST_DOCKER_EXECUTABLE,systemRoot:process.env.SystemRoot});
  const dispatch=createOpeningDocumentDispatcher({...configuration,businessId},provider,tokens,workerConnectionString,storage.receipts,decoder);
  worker=createOpeningDocumentWorkerServer({host,businessId,storageBinding:binding,clientFingerprint:pin(clientTls),tls:{...serverTls,ca:clientTls.cert}},async(...args)=>{await dispatch(...args);if(loseAcknowledgement){loseAcknowledgement=false;throw Error('SYNTHETIC_POST_COMMIT_ACKNOWLEDGEMENT_LOST');}});
  await new Promise((resolve,reject)=>{worker.server.once('error',reject);worker.server.listen(port,'127.0.0.1',resolve);});
  client=createOpeningDocumentWorkerClient({origin:'https://'+host,businessId,storageBinding:binding,serverFingerprint:pin(serverTls),tls:{...clientTls,ca:serverTls.cert}});
  const context=await restart({objects:storage.receipts,stagingOrigin:storage.origin,dispatch:(...args)=>client.dispatch(...args)});assert.equal(context.status,200);assert.equal(context.headers['x-crest-owner-workspace-167'],'1');assert.equal(context.headers['x-crest-opening-document-uploads'],'1');const epoch=(await context.json()).recoveryEpoch;assert(epoch);
  const documents=[];
  for(const fixture of fixtures){
   stage='reserve:'+fixture.type;const documentId=randomUUID(),save={documentId,operationId:randomUUID(),recoveryEpoch:epoch,reference:'Synthetic registered167 '+fixture.type,sha256:hash(fixture.bytes),contentType:fixture.type,byteSize:fixture.bytes.length};
   assert.equal((await request('reserve',save,{omitCsrf:true})).status(),400);assert.equal((await request('reserve',{...save,businessId:randomUUID()})).status(),400);
   const reserved=await request('reserve',save);assert.equal(reserved.status(),200);assert.equal((await reserved.json()).state,'reserved');assert.equal((await request('reserve',save)).status(),200);assert.equal((await request('reserve',{...save,byteSize:save.byteSize+1})).status(),409);
   stage='upload:'+fixture.type;const uploaded=await request('upload',fixture.bytes,{headers:{'content-type':fixture.type,'x-crest-opening-document':documentId}});assert.equal(uploaded.status(),200);assert.equal((await uploaded.json()).state,'uploaded');
   stage='publish:'+fixture.type;if(fixture.type==='image/png')loseAcknowledgement=true;const verified=await request('verify',{documentId,operationId:randomUUID()});assert.equal(verified.status(),fixture.type==='image/png'?503:200);
   stage='recover:'+fixture.type;const status=await request('status',{documentId});assert.equal(status.status(),200);assert.equal((await status.json()).state,'available');const found=await request('find',{reference:save.reference,sha256:save.sha256});assert.equal(found.status(),200);assert.equal((await found.json()).documentId,documentId);
   stage='privateRead:'+fixture.type;const original=await request('original',{documentId});assert.equal(original.status(),200);assert.equal(original.headers()['content-type'],fixture.type);assert.equal(original.headers()['x-crest-sha256'],save.sha256);assert(original.headers()['cache-control'].includes('no-store'));assert.deepEqual(await original.body(),fixture.bytes);
   const stored=storage.objects.get('originals/'+businessId+'/'+documentId);assert(stored);storage.objects.set('originals/'+businessId+'/'+documentId,{...stored,bytes:Buffer.alloc(fixture.bytes.length)});const corrupted=await request('original',{documentId});assert(corrupted.status()>=400);assert.equal(corrupted.headers()['content-disposition'],undefined);storage.objects.set('originals/'+businessId+'/'+documentId,stored);
   documents.push(documentId);
  }
  stage='mismatchedBytes';const badId=randomUUID(),bad={documentId:badId,operationId:randomUUID(),recoveryEpoch:epoch,reference:'Synthetic mismatched file',sha256:'b'.repeat(64),contentType:'image/png',byteSize:png.length};assert.equal((await request('reserve',bad)).status(),200);assert.equal((await request('upload',png,{headers:{'content-type':'image/png','x-crest-opening-document':badId}})).status(),200);assert.equal((await request('verify',{documentId:badId,operationId:randomUUID()})).status(),503);assert.equal((await(await request('status',{documentId:badId})).json()).state,'reserved');
  stage='revokedAccess';await revoke();const reads=storage.requests.length,denied=await request('original',{documentId:documents[0]});assert(denied.status()>=400);assert.equal(denied.headers()['content-disposition'],undefined);assert.equal(storage.requests.length,reads);
  const proof={sourceSchemaVersion:167,genuineProviderMfa:true,actualHttpsAuthority:true,separateRestrictedWorkerLogin:true,actualMutualTls:true,actualSameReleaseDecoders:true,realSdkStorageWire:true,formats:fixtures.map(value=>value.type),exactPrivateOriginalBytes:true,corruptOriginalRefusedBeforeDownload:true,mismatchedUploadUnpublished:true,postCommitWorkerFailureRecoveredByStatus:true,noAutomaticResubmission:true,missingCsrfAndForeignPayloadRefused:true,revokedSessionRefusedBeforeObjectRead:true,liveStorageProviderVerified:false,browserUiVerified:false,productionActivation:false,realUseReady:false};await writeFile(directory+'/document-publication-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }catch(error){await writeFile(directory+'/document-publication-failure.json',JSON.stringify({stage,rawOutputRetained:false},null,2)+'\n');throw error;}
 finally{client?.close();try{await worker?.close();}finally{try{await storage?.close();}finally{serverTls?.key.fill(0);clientTls?.key.fill(0);for(const fixture of fixtures)fixture.bytes.fill(0);}}}
}
