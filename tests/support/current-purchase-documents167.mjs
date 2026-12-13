// Current owner HTTP + genuine SQL authority + SDK storage + real mTLS decoders.
// Loopback object storage is synthetic; it does not establish provider policy.
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID,randomBytes,X509Certificate} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {custodyPhotoObjects} from './custody-photo-objects.mjs';
import {browserTestTls} from './browser-test-tls.mjs';
import {pdf} from './pdf-fixtures.mjs';
import {serverBuildIdentity} from '../../scripts/server-build-identity.mjs';
import {createReceiptDirectory} from '../../src/bookkeeping/expenses/receipt-directory.ts';
import {createReceiptWorkflow} from '../../src/bookkeeping/expenses/receipt-workflow.ts';
import {createSupplierOriginalDispatcher} from '../../src/bookkeeping/expenses/supplier-bill-original-directory.ts';
import {createReceiptWorkerServer,createReceiptWorkerClient,createSupplierWorkerServer,createSupplierWorkerClient} from '../../src/server/receipt-worker-transport.ts';
import {createLocalSandboxValidator,createSyntheticWindowsSandboxValidator} from '../../src/files/local-sandbox-validator.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const pin=value=>new X509Certificate(value.cert).fingerprint256.replaceAll(':','').toLowerCase();
export async function exerciseCurrentPurchaseDocuments167({configuration,provider,tokens,workerConnectionString,businessId,imageId,directory,restart,request,revoke}){
 assert.equal(process.env.CREST_ENV,'test');assert.match(imageId,/^sha256:[a-f0-9]{64}$/);
 const workers=[],clients=[],stores=[],materials=[],fixtures=[],dispatchCounts={receipt:0,supplier:0};let stage='image';
 const docker=args=>execFileSync('docker',args,{timeout:30000,maxBuffer:8*1024*1024,windowsHide:true}),probe=['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','node','--no-healthcheck'];
 assert.deepEqual(JSON.parse(docker([...probe,'--entrypoint','node',imageId,'--input-type=module','-e',"const app=await import('/app/server/application.mjs');console.log(JSON.stringify(app.getServerBuildIdentity()))"]).toString()),await serverBuildIdentity());
 try{
  const png=await sharp({create:{width:48,height:32,channels:3,background:'#224466'}}).png().toBuffer(),{heic}=JSON.parse(await readFile('release/toolchain.json','utf8'));
  fixtures.push({type:'image/png',bytes:png},{type:'image/jpeg',bytes:await sharp(png).jpeg().toBuffer()},{type:'application/pdf',bytes:pdf()},{type:'image/heic',bytes:docker([...probe,'--entrypoint','tar',imageId,'-xOzf','/app/.local/tools/heic/sources/libheif-'+heic.libheif+'.tar.gz','libheif-'+heic.libheif+'/tests/data/rainbow-451x461.heic'])});
  const decoder=process.platform==='linux'?createLocalSandboxValidator({imageId}):createSyntheticWindowsSandboxValidator({imageId,dockerExecutable:process.env.CREST_TEST_DOCKER_EXECUTABLE,systemRoot:process.env.SystemRoot});
  const domains={};
  for(const kind of ['receipt','supplier']){
   stage='worker:'+kind;const storage=await custodyPhotoObjects({bucket:'crest-synthetic-'+kind+'167'});stores.push(storage);const serverTls=await browserTestTls();materials.push(serverTls);const clientTls=await browserTestTls();materials.push(clientTls);
   const reserved=createServer();await new Promise(resolve=>reserved.listen(0,'127.0.0.1',resolve));const port=reserved.address().port;await new Promise(resolve=>reserved.close(resolve));const host='localhost:'+port,binding=randomBytes(32).toString('hex');
   const workflow=kind==='receipt'?createReceiptWorkflow(createReceiptDirectory({...configuration,businessId},provider,tokens),storage.receipts,decoder):null;
   const dispatch=kind==='receipt'?(...args)=>workflow.prepareAndPublish(...args):createSupplierOriginalDispatcher({...configuration,businessId},provider,tokens,workerConnectionString,storage.receipts,decoder);
   const state={storage,loseAcknowledgement:false};
   const worker=(kind==='receipt'?createReceiptWorkerServer:createSupplierWorkerServer)({host,businessId,storageBinding:binding,clientFingerprint:pin(clientTls),tls:{...serverTls,ca:clientTls.cert}},async(...args)=>{dispatchCounts[kind]++;await dispatch(...args);if(state.loseAcknowledgement){state.loseAcknowledgement=false;throw Error('SYNTHETIC_POST_COMMIT_ACKNOWLEDGEMENT_LOST');}});workers.push(worker);await new Promise((resolve,reject)=>{worker.server.once('error',reject);worker.server.listen(port,'127.0.0.1',resolve);});
   const client=(kind==='receipt'?createReceiptWorkerClient:createSupplierWorkerClient)({origin:'https://'+host,businessId,storageBinding:binding,serverFingerprint:pin(serverTls),tls:{...clientTls,ca:serverTls.cert}});clients.push(client);state.runtime={objects:storage.receipts,stagingOrigin:storage.origin,dispatch:(...args)=>client.dispatch(...args)};domains[kind]=state;
  }
  stage='context';const finance=await restart({receipts:domains.receipt.runtime,supplierOriginals:domains.supplier.runtime});assert.equal(finance.status,200);assert.equal(finance.headers['x-crest-owner-workspace-167'],'1');const epoch=(await finance.json()).recoveryEpoch;assert(epoch);
  const expense=await request('expenses/context',{});assert.equal(expense.status(),200);const expenseBinding=expense.headers()['x-crest-edit-binding'],financeBinding=finance.headers['x-crest-edit-binding'];assert(expenseBinding&&financeBinding);const records=[];
  for(const kind of ['receipt','supplier'])for(const fixture of fixtures){
   const receipt=kind==='receipt',state=domains[kind],parentId=randomUUID(),id=randomUUID(),binding=receipt?expenseBinding:financeBinding,prefix=receipt?'expense-receipts/':'supplier-original/';
   const call=(route,data,extra={})=>request(prefix+route,data,{...extra,headers:{'x-crest-edit-binding':binding,...extra.headers}});
   stage='parent:'+kind+':'+fixture.type;
   if(receipt){const saved=await request('expenses/save',{recoveryEpoch:epoch,operationId:randomUUID(),expenseId:parentId,expectedRevision:'0',paidOn:'2026-07-03',amountCents:'1299',currency:'USD',category:'supplies',description:'Synthetic registered167 receipt',vendor:'Synthetic supplier',paymentMethod:'card',reference:null,notes:null,voided:false,changeReason:null},{headers:{'x-crest-edit-binding':expenseBinding}});assert.equal(saved.status(),200);}
   else{const saved=await request('finance-accounts/supplier-bill-draft-save',{reference:{billId:parentId,recoveryEpoch:epoch,operationId:randomUUID(),expectedRevision:'0'},payload:{incurredOn:'2026-07-03',dueOn:'2026-07-10',unknownDueReason:null,vendor:'Synthetic supplier',unknownVendorReason:null,documentReference:'SYN-DOC-167',grossCents:'1299',purchaseTaxCents:'0',purpose:'Synthetic registered167 original',missingReceiptReason:'Original pending publication',splits:[{category:'supplies',grossCents:'1299'}],changeReason:null}},{headers:{'x-crest-edit-binding':financeBinding}});assert.equal(saved.status(),200);}
   stage='reserve:'+kind+':'+fixture.type;const reservation=receipt?{recoveryEpoch:epoch,operationId:randomUUID(),receiptId:id,expenseId:parentId,expenseRevision:'1',declaredType:fixture.type,byteSize:fixture.bytes.length}:{recoveryEpoch:epoch,operationId:randomUUID(),originalId:id,billId:parentId,billRevision:'1',contentType:fixture.type,byteSize:fixture.bytes.length};assert.equal((await call('reserve',reservation)).status(),200);
   stage='upload:'+kind+':'+fixture.type;assert.equal((await call(receipt?'upload-file':'upload',fixture.bytes,{headers:{'content-type':fixture.type,[receipt?'x-crest-receipt-id':'x-crest-supplier-original']:id}})).status(),200);
   const operationId=randomUUID(),publish=receipt?{recoveryEpoch:epoch,operationId,receiptId:id,expenseId:parentId,expenseRevision:'1'}:{originalId:id,operationId};if(fixture.type==='image/png')state.loseAcknowledgement=true;
   stage='publish:'+kind+':'+fixture.type;assert.equal((await call(receipt?'publish':'verify',publish)).status(),fixture.type==='image/png'?503:200);
   stage='recovery:'+kind+':'+fixture.type;const status=await call('status',receipt?{receiptId:id}:{originalId:id});assert.equal(status.status(),200);const view=await status.json();assert.equal(receipt?view.receipt.status:view.state,'available');assert.equal(receipt?view.receipt.sourceSha256:view.fileSha256,hash(fixture.bytes));
   if(receipt&&fixture.type==='image/png'){const original=await call('operation',{...publish,expectedRevision:'1'});assert.equal(original.status(),200);assert.equal((await original.json()).state,'committed');const count=dispatchCounts.receipt;assert.equal((await call('publish',publish)).status(),200);assert.equal(dispatchCounts.receipt,count);}
   stage='download:'+kind+':'+fixture.type;const download=await call(receipt?'download':'original',receipt?{receiptId:id,variant:'original'}:{originalId:id});assert.equal(download.status(),200);assert.equal(download.headers()['content-type'],fixture.type);assert(download.headers()['cache-control'].includes('no-store'));assert.deepEqual(await download.body(),fixture.bytes);
   const key='originals/'+businessId+'/'+id,stored=state.storage.objects.get(key);assert(stored);if(fixture.type==='image/png'){state.storage.objects.set(key,{...stored,bytes:Buffer.alloc(fixture.bytes.length)});const corrupt=await call(receipt?'download':'original',receipt?{receiptId:id,variant:'original'}:{originalId:id});assert(corrupt.status()>=400);assert.equal(corrupt.headers()['content-disposition'],undefined);state.storage.objects.set(key,stored);}
   records.push({kind,id,parentId});
  }
  stage='revokedAccess';await revoke();for(const kind of ['receipt','supplier']){const receipt=kind==='receipt',state=domains[kind],record=records.find(value=>value.kind===kind),reads=state.storage.requests.length,denied=await request((receipt?'expense-receipts/download':'supplier-original/original'),receipt?{receiptId:record.id,variant:'original'}:{originalId:record.id},{headers:{'x-crest-edit-binding':receipt?expenseBinding:financeBinding}});assert(denied.status()>=400);assert.equal(denied.headers()['content-disposition'],undefined);assert.equal(state.storage.requests.length,reads);}
  const proof={sourceSchemaVersion:167,genuineProviderMfa:true,actualOwnerHttps:true,actualParentDraftSaves:true,actualMutualTls:true,supplierRestrictedWorkerLogin:true,receiptExistingWebAuthority:true,actualSameReleaseDecoders:true,realSdkStorageWire:true,formats:fixtures.map(value=>value.type),receiptCount:4,supplierOriginalCount:4,postCommitWorkerFailuresRecoveredByStatus:true,receiptOriginalOperationRecovered:true,receiptRepeatDoesNotRedispatch:true,exactPrivateOriginalBytes:true,corruptOriginalsRefusedBeforeDownload:true,revokedProviderRefusedBeforeStorage:true,liveProviderVerified:false,browserUiVerified:false,productionActivation:false,realUseReady:false};await writeFile(directory+'/purchase-documents-proof.json',JSON.stringify(proof,null,2)+'\n');return {proof,records};
 }catch(error){await writeFile(directory+'/purchase-documents-failure.json',JSON.stringify({stage,rawOutputRetained:false},null,2)+'\n');throw error;}
 finally{for(const client of clients)client.close();await Promise.allSettled(workers.map(worker=>worker.close()));await Promise.allSettled(stores.map(store=>store.close()));for(const tls of materials)tls.key.fill(0);for(const fixture of fixtures)fixture.bytes.fill(0);}
}
