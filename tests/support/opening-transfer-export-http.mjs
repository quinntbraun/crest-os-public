// Genuine caller supplied by the main transfer journey. No synthetic sessions,
// response substitutes or direct export-job writes.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {setTimeout as delay} from 'node:timers/promises';
import {unzipSync} from 'fflate';
import {custodyFixture} from './source-export-custody-fixture.mjs';
import {openCandidate148SourceExportRuntime,openCandidate149SourceExportRuntime,sourceExportRuntimeBelongsTo} from '../../src/server/production-source-export-runtime.ts';
import {createSourceExportHttp} from '../../src/security/source-export-http.ts';
import {createSourceExportDownloadHttp} from '../../src/security/source-export-download-http.ts';
import {createPostedFinanceOwnerExportHttp} from '../../src/security/posted-finance-owner-export-http.ts';
import {createSourceExportOriginalHttp} from '../../src/security/source-export-original-http.ts';
import {isReceiptDownloadResponse,writeReceiptDownloadResponse} from '../../src/bookkeeping/expenses/receipt-download-response.ts';
import {createBoundedNodeServer,writeOriginalOperationResponse,writePostedFinanceExportResponse} from '../../src/server/node-server.ts';
import {isSourceExportDownloadResponse,writeSourceExportDownloadResponse} from '../../src/server/source-export-download-response.ts';
import {transportFromIncomingMessage} from '../../src/security/trusted-transport.ts';
import {describeCurrentSourceLogicalFiles,readCurrentSourceLogicalSelection} from '../../src/client/current-source-logical-files.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function exerciseOpeningTransferExportHttp({config,provider,tokens,owner,subject,factorId,exportUrl,candidate,credential,csrfToken,admin,original,sourceSchemaVersion=148}){
 assert([148,149].includes(sourceSchemaVersion));
 let runtime,custody,server;
 try{
  custody=await custodyFixture(async()=>{});const release='a'.repeat(40),migrationIdentity=candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
  const authentication={configuration:{...config,ingress:{kind:'direct'},loginKey:randomBytes(32),owner:{subject,factorId}},provider,tokens};
  runtime=(sourceSchemaVersion===149?openCandidate149SourceExportRuntime:openCandidate148SourceExportRuntime)({environment:'test',connectionString:exportUrl,migrationRegistrySha256:sha(JSON.stringify(candidate.registry,null,2)+'\n'),migrationIdentity,appReleaseId:release},owner.business,authentication,custody.store);
  assert(sourceExportRuntimeBelongsTo(runtime,owner.business,release,'test'));assert(!sourceExportRuntimeBelongsTo(runtime,owner.business,release,'production'));
  server=createBoundedNodeServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port,httpConfig={...config,origin,ingress:{kind:'direct'},businessId:owner.business,appReleaseId:release};
  const handler=createSourceExportHttp(httpConfig,provider,tokens,true,runtime),download=createSourceExportDownloadHttp(httpConfig,provider,tokens,runtime.forDownloads(),true),financial=createPostedFinanceOwnerExportHttp({...httpConfig,exportConnectionString:exportUrl,sourceSchemaVersion,syntheticMigrationIdentity:migrationIdentity},provider,tokens);
  const read=async input=>{assert.equal(input.sha256,original.sha256);const bytes=Buffer.from(original.files.get(input.key));assert.equal(sha(bytes),input.sha256);return bytes;},originalHandler=createSourceExportOriginalHttp(httpConfig,provider,tokens,{expense_receipt:read,supplier_document:read,condition_photo:read});
  assert.throws(()=>createSourceExportHttp({...httpConfig,environment:'production'},provider,tokens,true,runtime));
  server.on('request',async(message,outgoing)=>{const controller=new AbortController(),abort=()=>{if(!outgoing.writableFinished)controller.abort();};message.once('aborted',abort);outgoing.once('close',abort);try{
   const request=new Request(origin+message.url,{method:message.method,headers:message.headers,body:Readable.toWeb(message),duplex:'half',signal:controller.signal}),route=message.url==='/api/business/exports/original-file'?originalHandler:message.url==='/api/business/exports/posted-finance'?financial:message.url==='/api/business/exports/file'||message.url==='/api/business/exports/downloads'?download:handler,response=await route(request,transportFromIncomingMessage(message));
   if(message.url==='/api/business/exports/posted-finance'&&response.ok)await writePostedFinanceExportResponse(outgoing,response,controller.signal);else if(isReceiptDownloadResponse(response))await writeReceiptDownloadResponse(outgoing,response,controller.signal);else if(isSourceExportDownloadResponse(response))await writeSourceExportDownloadResponse(outgoing,response,controller.signal);else await writeOriginalOperationResponse(outgoing,response,controller.signal);
  }catch{outgoing.destroy();}finally{message.off('aborted',abort);outgoing.off('close',abort);}});
  const post=(route,body,headers={})=>fetch(origin+'/api/business/exports/'+route,{method:'POST',headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+credential,'x-crest-csrf':csrfToken,...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
  const context=await post('context',{});assert.equal(context.status,200);assert.equal((await context.json()).sourceSchemaVersion,sourceSchemaVersion);
  const exportRequest={schemaVersion:1,businessId:owner.business,commandType:'export.request',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,exportJobId:randomUUID(),appReleaseId:release,profile:'crest.current-business-source-bundle.v1',sourceSchemaVersion}},wire={originalJson:JSON.stringify(exportRequest)};
  assert.equal((await post('request',wire,{'x-crest-csrf':''})).status,400);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.export_jobs WHERE business_id=$1',[owner.business])).rows[0].n,0);
  const requested=await post('request',wire);assert.equal(requested.status,200);const receipt=await requested.json();assert.equal(receipt.receipt.job.source_schema_version,sourceSchemaVersion);
  const jobId=exportRequest.reference.exportJobId,deadline=Date.now()+90000;let job;do{job=(await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[jobId])).rows[0];if(job.state==='Ready')break;await delay(200);}while(Date.now()<deadline);assert.equal(job.state,'Ready');
  const plan=JSON.parse((await admin.query('SELECT request_text FROM crest_private.export_job_snapshots WHERE export_job_id=$1',[jobId])).rows[0].request_text).plan,objectCount=custody.objects.size;
  const repeated=await post('request',wire);assert.equal(repeated.status,200);assert.deepEqual(await repeated.json(),receipt);assert.equal(custody.objects.size,objectCount);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.export_job_attempts WHERE export_job_id=$1',[jobId])).rows[0].n,1);
  const inventory=[];let afterOrdinal=0;do{const response=await post('downloads',{exportJobId:jobId,generationId:plan.generationId,afterOrdinal});assert.equal(response.status,200);const page=await response.json();assert.equal(page.sourceSchemaVersion,sourceSchemaVersion);inventory.push(...page.files);afterOrdinal=page.nextOrdinal??0;}while(afterOrdinal);
  const binding={businessId:owner.business,generationId:plan.generationId,appReleaseId:release,sourceSchemaVersion},receive=async part=>{const response=await post('file',{exportJobId:jobId,generationId:plan.generationId,partId:part.partId});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());assert.equal(sha(bytes),part.sha256);return {name:part.fileName,bytes};};
  const root=inventory.find(part=>part.fileName==='source_manifest.json');assert(root);const manifest=await receive(root),descriptors=await describeCurrentSourceLogicalFiles(manifest.bytes.toString(),binding,new AbortController().signal),names=['crest_opening_transfer_settlements.csv','business_records.xlsx'],required=new Set(descriptors.filter(file=>names.includes(file.name)).flatMap(file=>file.parts.map(part=>part.name))),parts=[];
  for(const part of inventory)if(required.has(part.fileName))parts.push(await receive(part));
  const logical=await readCurrentSourceLogicalSelection(manifest.bytes.toString(),parts,binding,names,new AbortController().signal);assert.equal(logical.length,2);assert(logical.some(file=>file.name===names[0]));assert(logical.some(file=>file.name===names[1]));for(const file of logical)file.bytes.fill(0);
  assert.equal((await post('posted-finance',{}, {'x-crest-csrf':''})).status,400);const response=await post('posted-finance',{});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());assert.equal(sha(bytes),response.headers.get('x-crest-sha256'));const files=unzipSync(bytes),financialManifest=Buffer.from(files['manifest.json']).toString(),financialParts=Object.entries(files).filter(([name])=>!['manifest.json','export_delivery.json'].includes(name)).map(([name,data])=>({name,content:Buffer.from(data).toString()}));
  assert.equal(verifyFinanceSourceExport(financialManifest,financialParts,owner.business).profile,'crest.posted-finance-source.v26');assert(files['crest_opening_transfer_settlements.csv']);assert.equal(JSON.parse(financialManifest).sourceSchemaVersion,sourceSchemaVersion);
  const handoff=(await admin.query("SELECT result FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.export_access' AND state='committed' ORDER BY created_at DESC LIMIT 1",[owner.business])).rows[0].result;assert.equal(handoff.scope.sourceSchemaVersion,sourceSchemaVersion);assert.equal(handoff.scope.profile,'crest.posted-finance-source.v26');assert.equal(handoff.scope.archiveSha256,sha(bytes));
  const originalRequest={exportJobId:jobId,generationId:plan.generationId,kind:'supplier_document',attachmentId:original.id};assert.equal((await post('original-file',originalRequest,{'x-crest-csrf':''})).status,400);const originalResponse=await post('original-file',originalRequest);assert.equal(originalResponse.status,200);assert.deepEqual(Buffer.from(await originalResponse.arrayBuffer()),original.bytes);
  assert.notEqual((await post('original-file',{...originalRequest,attachmentId:randomUUID()})).status,200);
  return {queuedAndDownloaded:true,sourceSchemaVersion,downloadedPhysicalParts:parts.length,encryptedObjects:objectCount,oneAttemptOnReplay:true,downloadedLogicalFiles:logical.length,financialProfile:'crest.posted-finance-source.v26',auditedFinancialHandoff:true,retainedOpeningOriginalDelivered:true,outsideSnapshotOriginalRefused:true,originalStorage:'synthetic in-memory document fixture; encrypted export parts use actual loopback SDK'};
 }finally{await runtime?.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await custody?.close();}
}
