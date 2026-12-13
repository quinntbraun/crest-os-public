// Real TLS sockets/certificate verification and bounded HTTP transport. The
// dispatcher is a deliberate seam: this file proves neither MFA nor decoding.
import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {createServer} from 'node:net';
import {spawnSync} from 'node:child_process';
import {request} from 'node:https';
import {X509Certificate,randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,writeFile,rm,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {browserTestTls} from '../support/browser-test-tls.mjs';
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';
import {parseProductionProfile} from '../../src/server/production-configuration.ts';
import {productionPhotoWorkerBaseCapabilities} from '../../src/security/production-capabilities.ts';
import {checkDocumentDeployment} from '../../src/tooling/document-deployment-check.ts';
import {validateOwnTlsCertificate} from '../../src/server/tls-certificate.ts';
import {readPrivateToolText} from '../../src/tooling/private-tool-files.ts';
import {createReceiptWorkerServer,createReceiptWorkerClient,createPhotoWorkerServer,createPhotoWorkerClient,createSupplierWorkerServer,createSupplierWorkerClient,createOpeningDocumentWorkerServer,createOpeningDocumentWorkerClient} from '../../src/server/receipt-worker-transport.ts';

let serverTls,clientTls,otherTls;
const businessId=randomUUID(),receiptId=randomUUID(),operationId=randomUUID(),credential=randomBytes(32).toString('base64url');
const storageBinding=randomBytes(32).toString('hex');
const pin=tls=>new X509Certificate(tls.cert).fingerprint256.replaceAll(':','').toLowerCase();
before(async()=>{
 if(process.env.CREST_TEST_TLS_FIXTURE_FILE){assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');assert.match(process.env.CREST_TEST_TLS_FIXTURE_FILE,/^\/tmp\/crest-tls-[a-zA-Z0-9]+\/fixtures\.json$/);const input=JSON.parse(await readPrivateToolText(process.env.CREST_TEST_TLS_FIXTURE_FILE,65536,new AbortController().signal));assert.deepEqual(Object.keys(input).sort(),['client','other','server']);const values=['server','client','other'].map(name=>{const value=input[name];assert.deepEqual(Object.keys(value).sort(),['cert','key']);for(const field of ['key','cert'])assert.equal(Buffer.from(value[field],'base64').toString('base64'),value[field]);return {key:Buffer.from(value.key,'base64'),cert:Buffer.from(value.cert,'base64')};});[serverTls,clientTls,otherTls]=values;
 }else{serverTls=await browserTestTls();clientTls=await browserTestTls();otherTls=await browserTestTls();}
});
after(()=>{serverTls?.key.fill(0);clientTls?.key.fill(0);otherTls?.key.fill(0);});
async function fixture(dispatch,clientFingerprint,kind='receipt',serviceDispatch){
 // Reserve an OS-selected loopback port, release it, then bind this exact port.
 // A collision fails this fixture instead of silently changing its identity.
 const reservation=createServer();await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));const port=reservation.address().port;
 await new Promise(resolve=>reservation.close(resolve));
 const host=`localhost:${port}`,factory={'receipt':createReceiptWorkerServer,'custody-photo':createPhotoWorkerServer,'supplier-original':createSupplierWorkerServer,'opening-document':createOpeningDocumentWorkerServer}[kind],worker=factory({host,businessId,storageBinding,clientFingerprint:clientFingerprint??pin(clientTls),tls:{...serverTls,ca:clientTls.cert}},dispatch,serviceDispatch);
 await new Promise((resolve,reject)=>{worker.server.once('error',reject);worker.server.listen(port,'127.0.0.1',resolve);});
 const config={origin:`https://${host}`,businessId,storageBinding,serverFingerprint:pin(serverTls),tls:{...clientTls,ca:serverTls.cert}};
 const clients=[];let stopping;
 return {worker,config,client(patch={}){const client={'receipt':createReceiptWorkerClient,'custody-photo':createPhotoWorkerClient,'supplier-original':createSupplierWorkerClient,'opening-document':createOpeningDocumentWorkerClient}[kind]({...config,...patch});clients.push(client);return client;},async close(){for(const client of clients)client.close();stopping??=worker.close();await stopping;}};
}
const signal=()=>AbortSignal.timeout(5000);
test('local profile preparation checks all five real certificate pairs without accepting a production release',async()=>{
 const parent=resolve(tmpdir()),directory=await mkdtemp(join(parent,'crest-profile-tls-'));
 try{
  const write=async(name,bytes)=>{const path=join(directory,name);await writeFile(path,bytes,{mode:0o600});return path;};
  const serverKey=await write('server.key',serverTls.key),serverCert=await write('server.pem',serverTls.cert),clientKey=await write('client.key',clientTls.key),clientCert=await write('client.pem',clientTls.cert);
  const value=recoveryConfigurationFixture({businessId,appReleaseId:'a'.repeat(40),migrationRegistrySha256:'5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34',sourceSchemaVersion:167,referenceDirectoryId:randomUUID()}).profile;
  value.origin='https://localhost';value.tls={keyFile:serverKey,certFile:serverCert};
  for(const name of ['receipts','photos','supplierOriginals','openingDocuments'])Object.assign(value[name].worker,{keyFile:clientKey,certFile:clientCert,caFile:serverCert});
  const profile=parseProductionProfile(JSON.stringify(value)),result=await profile.checkLocalFiles();
  assert.equal(result.certificatePairsChecked,5);assert.equal(result.workerTrustFilesRead,4);assert.equal(result.productionReleaseAccepted,false);assert.equal(result.productionReady,false);assert.equal(result.peerConnectivityVerified,false);assert.equal(result.providerAccessVerified,false);assert.equal(result.storageAccessVerified,false);assert.equal(result.externalIngressTlsRequired,false);
  await assert.rejects(profile.forServer(),{message:'PRODUCTION_CONFIGURATION_REQUIRED'});
  await writeFile(clientKey,otherTls.key);await assert.rejects(profile.checkLocalFiles(),{message:'PRODUCTION_CONFIGURATION_REQUIRED'});
  await writeFile(clientKey,clientTls.key);value.origin='https://wrong.example.com';await assert.rejects(parseProductionProfile(JSON.stringify(value)).checkLocalFiles(),{message:'PRODUCTION_CONFIGURATION_REQUIRED'});
 }finally{assert.equal(dirname(directory),parent);assert.match(directory.slice(parent.length+1),/^crest-profile-tls-[A-Za-z0-9]+$/);assert.equal((await lstat(directory)).isSymbolicLink(),false);await rm(directory,{recursive:true,force:true});}
});
test('document deployment comparison binds all four private worker profiles to their application',async()=>{
 const parent=resolve(tmpdir()),directory=await mkdtemp(join(parent,'crest-deployment-tls-'));
 try{
  const write=async(name,bytes)=>{const path=join(directory,name);await writeFile(path,bytes,{mode:0o600});return path;},json=async(name,value)=>write(name,JSON.stringify(value));
  const serverKey=await write('server.key',serverTls.key),serverCert=await write('server.pem',serverTls.cert),clientKey=await write('client.key',clientTls.key),clientCert=await write('client.pem',clientTls.cert);
  const main=recoveryConfigurationFixture({businessId,appReleaseId:'a'.repeat(40),migrationRegistrySha256:'5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34',sourceSchemaVersion:167,referenceDirectoryId:randomUUID()}).profile;
  main.origin='https://localhost';main.tls={keyFile:serverKey,certFile:serverCert};const workerProfileFiles={},wrappers={},authProfiles={};
  for(const [i,kind,section]of [[0,'receipt','receipts'],[1,'custody-photo','photos'],[2,'supplier-original','supplierOriginals'],[3,'opening-document','openingDocuments']]){
   Object.assign(main[section].worker,{origin:'https://localhost:'+String(4320+i),serverFingerprint:pin(serverTls),keyFile:clientKey,certFile:clientCert,caFile:serverCert});
   const authentication={schemaVersion:1,origin:main[section].worker.origin,listen:{address:'127.0.0.1',port:4320+i},businessId,authentication:structuredClone(main.authentication),tls:{keyFile:serverKey,certFile:serverCert},capabilities:kind==='receipt'?['customers','operationResolution','expenses']:kind==='custody-photo'?[...productionPhotoWorkerBaseCapabilities]:['operationResolution']};
   const authPath=await json(kind+'-auth.json',authentication),connection=new URL(main.authentication.databaseUrl);connection.username='crest_dispatch_'+String(i);
   const wrapper={schemaVersion:1,authenticationProfileFile:authPath,storage:structuredClone(main[section].storage),imageId:'sha256:'+'d'.repeat(64),clientCAFile:clientCert,clientFingerprint:pin(clientTls),...kind==='receipt'?{}:{workerConnectionString:connection.toString()}};
   workerProfileFiles[kind]=await json(kind+'.json',wrapper);wrappers[kind]=wrapper;authProfiles[kind]=authentication;
  }
  const applicationProfileFile=await json('application.json',main),input={applicationProfileFile,workerProfileFiles},run=()=>checkDocumentDeployment(input,new AbortController().signal),failure={message:'DOCUMENT_DEPLOYMENT_LOCAL_CHECK_REQUIRED'};
  const report=await run();assert.equal(report.workerProfilesChecked,4);assert.equal(report.reciprocalLeafPinsMatched,true);assert.equal(report.sessionAndProviderSettingsMatched,true);assert.equal(report.productionReady,false);assert.equal(report.peerConnectivityVerified,false);assert.equal(report.imageReleaseVerified,false);
  const cli=spawnSync(process.execPath,['--conditions=react-server','scripts/check-document-deployment.mjs',applicationProfileFile,'--receipt',workerProfileFiles.receipt,'--photo',workerProfileFiles['custody-photo'],'--supplier',workerProfileFiles['supplier-original'],'--opening-document',workerProfileFiles['opening-document']],{encoding:'utf8',windowsHide:true,timeout:15000});assert.equal(cli.status,0);assert.equal(cli.stderr,'');assert.equal(JSON.parse(cli.stdout).workerProfilesChecked,4);
  const duplicate=spawnSync(process.execPath,['--conditions=react-server','scripts/check-document-deployment.mjs',applicationProfileFile,'--receipt',workerProfileFiles.receipt,'--receipt',workerProfileFiles.receipt],{encoding:'utf8',windowsHide:true,timeout:15000});assert.equal(duplicate.status,1);assert.equal(duplicate.stdout,'');assert.equal(duplicate.stderr,'DOCUMENT_DEPLOYMENT_LOCAL_CHECK_REQUIRED\n');
  const absent={...workerProfileFiles};delete absent.receipt;await assert.rejects(checkDocumentDeployment({...input,workerProfileFiles:absent},new AbortController().signal),failure);
  const receipt=wrappers.receipt,auth=authProfiles.receipt,originalBucket=receipt.storage.bucket,originalKey=auth.authentication.loginKey;
  receipt.storage.bucket='crest-private-other';await json('receipt.json',receipt);await assert.rejects(run(),failure);receipt.storage.bucket=originalBucket;
  receipt.clientFingerprint=pin(otherTls);await json('receipt.json',receipt);await assert.rejects(run(),failure);receipt.clientFingerprint=pin(clientTls);await json('receipt.json',receipt);
  auth.authentication.loginKey=randomBytes(32).toString('base64url');await json('receipt-auth.json',auth);await assert.rejects(run(),failure);auth.authentication.loginKey=originalKey;
  const originalBusiness=auth.businessId;auth.businessId=randomUUID();await json('receipt-auth.json',auth);await assert.rejects(run(),failure);auth.businessId=originalBusiness;
  const originalDatabase=auth.authentication.databaseUrl,otherDatabase=new URL(originalDatabase);otherDatabase.pathname='/other_database';auth.authentication.databaseUrl=otherDatabase.toString();await json('receipt-auth.json',auth);await assert.rejects(run(),failure);auth.authentication.databaseUrl=originalDatabase;
  auth.capabilities.push('vehicles');await json('receipt-auth.json',auth);await assert.rejects(run(),failure);auth.capabilities.pop();auth.authentication.tokenKeys.reverse();await json('receipt-auth.json',auth);assert.equal((await run()).workerProfilesChecked,4);
  main.receipts.worker.serverFingerprint=pin(otherTls);await json('application.json',main);await assert.rejects(run(),failure);
  const cancelled=new AbortController();cancelled.abort();await assert.rejects(checkDocumentDeployment(input,cancelled.signal),failure);
 }finally{assert.equal(dirname(directory),parent);assert.match(directory.slice(parent.length+1),/^crest-deployment-tls-[A-Za-z0-9]+$/);assert.equal((await lstat(directory)).isSymbolicLink(),false);await rm(directory,{recursive:true,force:true});}
});
test('local TLS preflight checks real certificate validity, private-key pairing and SAN hostname before startup',()=>{
 const certificate=new X509Certificate(serverTls.cert);validateOwnTlsCertificate({...serverTls,hostname:'localhost'});validateOwnTlsCertificate({...serverTls,hostname:'127.0.0.1'});
 assert.throws(()=>validateOwnTlsCertificate({...serverTls,hostname:'other.example.com'}),/TLS_CERTIFICATE_REVIEW_REQUIRED/);assert.throws(()=>validateOwnTlsCertificate({...serverTls,key:clientTls.key}),/TLS_CERTIFICATE_REVIEW_REQUIRED/);assert.throws(()=>validateOwnTlsCertificate({...serverTls,cert:Buffer.from('invalid certificate')}),/TLS_CERTIFICATE_REVIEW_REQUIRED/);
 for(const at of [Date.parse(certificate.validFrom)-1,Date.parse(certificate.validTo),NaN])assert.throws(()=>validateOwnTlsCertificate(serverTls,at),/TLS_CERTIFICATE_REVIEW_REQUIRED/);
});
test('all file-worker server constructors refuse a leaf for a different configured hostname',()=>{
 for(const factory of [createReceiptWorkerServer,createPhotoWorkerServer,createSupplierWorkerServer,createOpeningDocumentWorkerServer])assert.throws(()=>factory({host:'other.example.com',businessId,storageBinding,clientFingerprint:pin(clientTls),tls:{...serverTls,ca:clientTls.cert}},async()=>{}),/RECEIPT_WORKER_UNCONFIRMED/);
});
test('worker constructors refuse expired own server/client certificates without opening a socket',()=>{
 const actualNow=Date.now;try{Date.now=()=>Date.parse(new X509Certificate(serverTls.cert).validTo)+86400000;for(const factory of [createReceiptWorkerServer,createPhotoWorkerServer,createSupplierWorkerServer,createOpeningDocumentWorkerServer])assert.throws(()=>factory({host:'localhost',businessId,storageBinding,clientFingerprint:pin(clientTls),tls:{...serverTls,ca:clientTls.cert}},async()=>{}),/RECEIPT_WORKER_UNCONFIRMED/);for(const factory of [createReceiptWorkerClient,createPhotoWorkerClient,createSupplierWorkerClient,createOpeningDocumentWorkerClient])assert.throws(()=>factory({origin:'https://localhost',businessId,storageBinding,serverFingerprint:pin(serverTls),tls:{...clientTls,ca:serverTls.cert}}),/RECEIPT_WORKER_UNCONFIRMED/);}finally{Date.now=actualNow;}
});
test('real mutual TLS delivers only scoped identifiers and credential, then confirms the exact bounded reply',async()=>{
 const calls=[],f=await fixture(async(...args)=>{calls.push(args.slice(0,4));assert.equal(args[4].aborted,false);});
 try{await f.client().dispatch(credential,businessId,receiptId,operationId,signal());assert.deepEqual(calls,[[credential,businessId,receiptId,operationId]]);}finally{await f.close();}
});
test('a wrong worker leaf pin fails before any dispatcher receives credentials',async()=>{
 let calls=0;const f=await fixture(async()=>{calls++;});
 try{await assert.rejects(f.client({serverFingerprint:pin(otherTls)}).dispatch(credential,businessId,receiptId,operationId,signal()),/RECEIPT_WORKER_UNCONFIRMED/);assert.equal(calls,0);}finally{await f.close();}
});
test('an untrusted client certificate and a trusted certificate with a wrong leaf pin cannot dispatch',async()=>{
 for(const wrongPin of [false,true]){
  let calls=0;const f=await fixture(async()=>{calls++;},wrongPin?pin(otherTls):undefined);
  try{
   const client=f.client(wrongPin?{}:{tls:{...otherTls,ca:serverTls.cert}});
   await assert.rejects(client.dispatch(credential,businessId,receiptId,operationId,signal()),/RECEIPT_WORKER_UNCONFIRMED/);assert.equal(calls,0);
  }finally{await f.close();}
 }
});
function raw(config,body,patch={},route='/v1/receipts/verify'){
 return new Promise((resolve,reject)=>{
  const outgoing=request(new URL(route,config.origin),{method:'POST',...config.tls,rejectUnauthorized:true,agent:false,signal:signal(),headers:{'content-type':'application/json','content-length':String(Buffer.byteLength(body)),...patch}},incoming=>{
   const chunks=[];incoming.on('data',bytes=>chunks.push(bytes));incoming.on('error',reject);incoming.on('end',()=>resolve({status:incoming.statusCode,body:Buffer.concat(chunks).toString()}));
  });outgoing.once('error',reject);outgoing.end(body);
 });
}
test('foreign business, duplicate names, extra candidate data, excessive bodies and browser cookies never dispatch',async()=>{
 let calls=0;const f=await fixture(async()=>{calls++;}),input={version:1,credential,businessId,storageBinding,receiptId,operationId};
 try{
  for(const body of [JSON.stringify({...input,businessId:randomUUID()}),JSON.stringify({...input,storageBinding:randomBytes(32).toString('hex')}),JSON.stringify({...input,candidate:{status:'Available'}}),JSON.stringify(input).replace('{','{"version":1,'),' '.repeat(1025)]){
   const result=await raw(f.config,body);assert.equal(result.status,503);assert.deepEqual(JSON.parse(result.body),{state:'unconfirmed'});
  }
  assert.equal((await raw(f.config,JSON.stringify(input),{cookie:'session=browser'})).status,503);assert.equal(calls,0);
 }finally{await f.close();}
});
test('one active worker request rejects concurrent work without executing a second operation',async()=>{
 let release,entered,calls=0;const started=new Promise(resolve=>{entered=resolve;}),barrier=new Promise(resolve=>{release=resolve;});
 const f=await fixture(async()=>{calls++;entered();await barrier;});
 try{
  const first=f.client().dispatch(credential,businessId,receiptId,operationId,signal());await started;
  await assert.rejects(f.client().dispatch(credential,businessId,randomUUID(),randomUUID(),signal()),/RECEIPT_WORKER_UNCONFIRMED/);assert.equal(calls,1);release();await first;
 }finally{release();await f.close();}
});
test('caller cancellation aborts the active worker signal and never reports success',async()=>{
 let entered,stopped;const started=new Promise(resolve=>{entered=resolve;}),ended=new Promise(resolve=>{stopped=resolve;});
 const f=await fixture(async(_credential,_business,_receipt,_operation,current)=>{entered();await new Promise(resolve=>current.addEventListener('abort',resolve,{once:true}));stopped();throw Error('cancelled');});
 try{
  const controller=new AbortController(),result=f.client().dispatch(credential,businessId,receiptId,operationId,controller.signal),refused=assert.rejects(result,/RECEIPT_WORKER_UNCONFIRMED/);
  await started;controller.abort();await refused;await Promise.race([ended,new Promise((_,reject)=>setTimeout(()=>reject(Error('Worker cancellation missing')),2000).unref())]);
 }finally{await f.close();}
});
test('worker shutdown waits for the active dispatch cleanup to settle',{timeout:5000},async()=>{
 let entered,aborted,release;const started=new Promise(resolve=>{entered=resolve;}),stopped=new Promise(resolve=>{aborted=resolve;}),cleanup=new Promise(resolve=>{release=resolve;});
 const f=await fixture(async(_credential,_business,_receipt,_operation,current)=>{entered();await new Promise(resolve=>current.addEventListener('abort',resolve,{once:true}));aborted();await cleanup;});
 try{
  const result=f.client().dispatch(credential,businessId,receiptId,operationId,signal()),refused=assert.rejects(result,/RECEIPT_WORKER_UNCONFIRMED/);await started;
  let closed=false;const closing=f.close().then(()=>{closed=true;});await stopped;assert.equal(closed,false);release();await closing;await refused;
 }finally{release();await f.close();}
});
test('the photo protocol delivers only the exact immutable custody scope over mutual TLS',async()=>{
 const scope={businessId,jobVehicleId:randomUUID(),photoId:randomUUID()},calls=[];
 const f=await fixture(async(currentCredential,currentScope,currentSignal)=>{assert.equal(currentSignal.aborted,false);assert.equal(Object.isFrozen(currentScope),true);calls.push([currentCredential,currentScope]);},undefined,'custody-photo');
 try{await f.client().dispatch(credential,scope,signal());assert.deepEqual(calls,[[credential,scope]]);}finally{await f.close();}
});
test('photo workers refuse receipt endpoints, receipt payloads, foreign storage and candidate metadata',async()=>{
 let calls=0;const f=await fixture(async()=>{calls++;},undefined,'custody-photo'),input={version:1,credential,businessId,storageBinding,jobVehicleId:randomUUID(),photoId:randomUUID()};
 try{
  const receipt={version:1,credential,businessId,storageBinding,receiptId,operationId};
  for(const body of [receipt,{...input,storageBinding:randomBytes(32).toString('hex')},{...input,candidate:{status:'Available'}}])assert.equal((await raw(f.config,JSON.stringify(body),{},'/v1/custody-photos/verify')).status,503);
  assert.equal((await raw(f.config,JSON.stringify(receipt))).status,503);assert.equal(calls,0);
 }finally{await f.close();}
});
test('service photo attestation is scoped to one recovery epoch on a distinct mutual TLS route',async()=>{
 const photoId=randomUUID(),epoch=randomUUID(),calls=[];
 const f=await fixture(async()=>assert.fail('wrong dispatcher'),undefined,'custody-photo',
  async(...args)=>{calls.push(args.slice(0,4));});
 const route='/v1/service-photos/verify',input={version:1,businessId,credential,storageBinding,photoId,epoch};
 try{
  await f.client().serviceDispatch(credential,businessId,photoId,epoch,signal());
  for(const body of [{...input,jobVehicleId:randomUUID()},{...input,epoch:null},{...input,storageBinding:'a'.repeat(64)},
   {...input,businessId:randomUUID()},{...input,metadata:{}}])assert.equal((await raw(f.config,JSON.stringify(body),{},route)).status,503);
  assert.equal((await raw(f.config,JSON.stringify(input),{},'/v1/custody-photos/verify')).status,503);
  assert.deepEqual(calls,[[credential,businessId,photoId,epoch]]);
 }finally{await f.close();}
});
test('the supplier protocol delivers exact original/operation IDs over mutual TLS',async()=>{
 const originalId=randomUUID(),calls=[],f=await fixture(async(...args)=>{calls.push(args.slice(0,4));},undefined,'supplier-original');
 try{await f.client().dispatch(credential,businessId,originalId,operationId,signal());assert.deepEqual(calls,[[credential,businessId,originalId,operationId]]);}finally{await f.close();}
});
test('opening-document transport authenticates a scoped dispatch and rejects cross-purpose jobs',async()=>{
 const documentId=randomUUID(),calls=[],f=await fixture(async(...args)=>{calls.push(args.slice(0,4));},undefined,'opening-document');
 const input={version:1,credential,businessId,storageBinding,documentId,operationId};
 try{
  await f.client().dispatch(credential,businessId,documentId,operationId,signal());
  assert.deepEqual(calls,[[credential,businessId,documentId,operationId]]);
  for(const value of [
   {version:1,credential,businessId,storageBinding,originalId:documentId,operationId},
   {version:1,credential,businessId,storageBinding,receiptId:documentId,operationId},
   {...input,businessId:randomUUID()},
   {...input,storageBinding:randomBytes(32).toString('hex')},
   {...input,candidate:{status:'Available'}},
  ])assert.equal((await raw(f.config,JSON.stringify(value),{},'/v1/opening-documents/verify')).status,503);
  for(const route of ['/v1/supplier-originals/verify','/v1/receipts/verify'])assert.equal((await raw(f.config,JSON.stringify(input),{},route)).status,503);
  assert.equal(calls.length,1);
 }finally{await f.close();}
});

test('supplier workers reject receipt/photo payloads, wrong storage and candidate metadata',async()=>{
 let calls=0;const f=await fixture(async()=>{calls++;},undefined,'supplier-original'),input={version:1,credential,businessId,storageBinding,originalId:randomUUID(),operationId};
 try{
  for(const value of [{version:1,credential,businessId,storageBinding,receiptId,operationId},{version:1,credential,businessId,storageBinding,jobVehicleId:randomUUID(),photoId:randomUUID()},{...input,storageBinding:randomBytes(32).toString('hex')},{...input,candidate:{status:'Available'}}])assert.equal((await raw(f.config,JSON.stringify(value),{},'/v1/supplier-originals/verify')).status,503);
  assert.equal((await raw(f.config,JSON.stringify(input))).status,503);assert.equal(calls,0);
 }finally{await f.close();}
});
