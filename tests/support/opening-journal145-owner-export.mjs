// Populated candidate145 job/worker/download with actual encrypted parts and a
// separately read-verified opening original. No provider or production claims.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import sharp from 'sharp';
import {imageValidationVersion} from '../../src/files/validation-contract.ts';
import {createCurrentBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {createCurrentBusinessExportWorker} from '../../src/security/business-source-export-worker.ts';
import {createSourceExportInventoryBuilder} from '../../src/client/source-export-download-inventory.ts';
import {createCurrentSourceFileReader} from '../../src/client/current-source-file-reader.ts';
import {createSourceExportDownloadReader} from '../../src/security/source-export-download-reader.ts';
import {parseSourceExportDownloadPermit,sourceExportDownloadPermitRecord,parseSourceExportDownloadAccessReceipt} from '../../src/security/source-export-download-permit.ts';
import {createExportOriginalReader} from '../../src/security/source-export-original-reader.ts';
import {currentBusinessSourceInventory144} from '../../src/security/current-business-source-inventory.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {custodyFixture} from './source-export-custody-fixture.mjs';
import {custodyPhotoObjects} from './custody-photo-objects.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args)).rows[0].result;}
export async function exerciseOpeningJournal145OwnerExport({sandbox,target,admin,finance,web,owner,candidate,exportTarget,job}){
 const auth=()=>[...owner.auth(),owner.epoch],documentId=randomUUID(),pendingId=randomUUID();
 const bytes=await sharp({create:{width:1,height:1,channels:3,background:'#304b68'}}).png().toBuffer(),preview=await sharp(bytes).jpeg().toBuffer();
 const reserved=await command(finance,'reserve_fictional_opening_document',[...auth(),randomUUID(),documentId,'Synthetic145 opening original',sha(bytes),'image/png',bytes.length]),r=reserved.receipt.reservation;
 const workerConnection=await sandbox.connect(target);await workerConnection.query('SET ROLE crest_supplier_bill_document_worker');
 const document={status:'PrivateValidatedCandidate',validationVersion:imageValidationVersion,source:{sha256:sha(bytes),byteSize:bytes.length,detectedType:'image/png',width:1,height:1},original:{key:r.originalKey,byteSize:bytes.length,sha256:sha(bytes)},preview:{key:r.previewKey,byteSize:preview.length,sha256:sha(preview),contentType:'image/jpeg',width:1,height:1}};
 assert.equal((await command(workerConnection,'publish_fictional_opening_document',[...auth(),randomUUID(),documentId,document])).state,'committed');
 await command(finance,'reserve_fictional_opening_document',[...auth(),randomUUID(),pendingId,'Synthetic145 pending original',sha(bytes),'image/png',bytes.length]);
 let custody,originals,browserReader,inventoryBuilder;
 try{
  custody=await custodyFixture(async()=>{});originals=await custodyPhotoObjects({bucket:'crest-synthetic-opening145-originals'});
  originals.objects.set(r.originalKey,{bytes:Buffer.from(bytes),type:'image/png'});originals.objects.set(r.previewKey,{bytes:Buffer.from(preview),type:'image/jpeg'});
  const leaseId=randomUUID(),claimed=await command(web,'claim_source_export',[...auth(),randomUUID(),job.jobId,'1',leaseId]);
  const stages={authorize:'authorize_source_export_worker',snapshot:'record_source_export_snapshot',intent:'record_source_export_part_intent',verified:'record_source_export_part_verified',ready:'record_source_export_ready'},readyOperation=randomUUID();
  const jobs=Object.fromEntries(Object.entries(stages).map(([stage,name])=>[stage,value=>command(web,name,[...auth(),...stage==='ready'?[readyOperation,claimed.receipt.job.version]:[],JSON.stringify(value)])]));
  const collector=createCurrentBusinessSourceCollector({businessId:owner.business,environment:'test',connectionString:exportTarget,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))});
  const worker=createCurrentBusinessExportWorker({businessId:owner.business,appReleaseId:job.release,sourceSchemaVersion:145},collector,custody.store,jobs);
  const delivered=(await worker.run({formatVersion:1,profile:'crest.current-business-source-bundle.v1',businessId:owner.business,actorId:owner.actor,exportJobId:job.jobId,recoveryEpoch:owner.epoch,leaseId},new AbortController().signal)).forServer();
  assert.equal((await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[job.jobId])).rows[0].state,'Ready');
  inventoryBuilder=createSourceExportInventoryBuilder(owner.business,job.jobId);for(let request=inventoryBuilder.request();request;request=inventoryBuilder.request())inventoryBuilder.append(await command(web,'read_source_export_download_page',[...owner.auth(),job.jobId,delivered.generationId,request.afterOrdinal]));
  const inventory=inventoryBuilder.snapshot().forDownloadInventory();assert.equal(inventory.header.sourceSchemaVersion,145);
  const access={async downloadPart(_credential,request){const raw=await command(web,'read_source_export_download_part',[...owner.auth(),request.exportJobId,request.generationId,request.partId]);return {forServer:()=>parseSourceExportDownloadPermit(raw,owner.business,owner.actor,request)};},async recordDownloadAccess(_credential,request,permit){const raw=await command(web,'record_source_export_download_access',[...owner.auth(),request.exportJobId,request.generationId,request.partId,JSON.stringify(sourceExportDownloadPermitRecord(permit))]);return {forServer:()=>parseSourceExportDownloadAccessReceipt(raw,permit)};}};
  const delivery=createSourceExportDownloadReader(owner.business,access,custody.store),signal=new AbortController().signal;
  browserReader=createCurrentSourceFileReader(inventory,{async receive(_header,file,_proof,current,consume){await delivery.deliver('synthetic145-authority',{exportJobId:job.jobId,generationId:delivered.generationId,partId:file.partId},current,consume);}});
  const fresh=async()=>({credential:'synthetic145-authority',expiresAt:Date.now()+60000}),logical=await browserReader.list(fresh,signal);assert(logical.some(file=>file.name==='business_records.xlsx'));
  const downloaded={};for(const name of['crest_private_operations.csv','current_business_escape_map.json','attachment_inventory.json','business_records.xlsx'])await browserReader.receive(name,fresh,signal,async file=>{downloaded[name]=Buffer.from(file.bytes);});
  const escapes=JSON.parse(downloaded['current_business_escape_map.json'].toString()),columns=currentBusinessSourceInventory144.find(row=>row.source==='crest_private.operations').columns;
  const operations=readCurrentBusinessCsv(downloaded['crest_private_operations.csv'].toString(),columns,escapes['crest_private_operations.csv']??[]),retired=operations.filter(row=>row.command_type==='finance.opening_journal.retire');
  assert.equal(retired.length,(await admin.query("SELECT count(*)::integer AS count FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.opening_journal.retire'",[owner.business])).rows[0].count);assert(retired.length>0);
  const attachments=JSON.parse(downloaded['attachment_inventory.json'].toString());assert.equal(attachments.attachments.find(row=>row.attachmentId===documentId).status,'available');assert.equal(attachments.attachments.find(row=>row.attachmentId===pendingId).status,'reserved');assert.equal(downloaded['business_records.xlsx'].subarray(0,2).toString(),'PK');
  let committedAudit;
  const originalAccess={read:async(_credential,request)=>({actorId:owner.actor,record:await command(web,'read_source_export_original',[...owner.auth(),request.exportJobId,request.generationId,request.kind,request.attachmentId])}),record:async(_credential,request,permit)=>{committedAudit=await command(web,'record_source_export_original_access',[...owner.auth(),request.exportJobId,request.generationId,request.kind,request.attachmentId,JSON.stringify(permit)]);return committedAudit;}};
  const originalRead=(input,signal)=>originals.receipts.intakeStore.readVerifiedCandidate(input,signal),photoRead=(input,signal)=>originals.store.readVerifiedCandidate(input,signal);
  const originalReader=createExportOriginalReader(owner.business,originalAccess,{supplier_document:originalRead,expense_receipt:originalRead,condition_photo:photoRead});
  let received=false;await originalReader.deliver('synthetic145-authority',{exportJobId:job.jobId,generationId:delivered.generationId,kind:'supplier_document',attachmentId:documentId},signal,async file=>{
   assert.equal(file.header.sourceSchemaVersion,145);assert.deepEqual(Buffer.from(file.bytes),bytes);assert.equal((await admin.query('SELECT state FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,committedAudit.operationId])).rows[0].state,'committed');received=true;
  });assert(received);
  await assert.rejects(command(web,'read_source_export_original',[...owner.auth(),job.jobId,delivered.generationId,'supplier_document',pendingId]),{code:'42501'});
  assert(custody.requests.some(row=>row.method==='PUT'));assert(custody.requests.some(row=>row.method==='GET'));assert(originals.requests.length>0);
  return {profile:'crest.candidate145-owner-export-acceptance.v1',sourceSchemaVersion:145,jobReady:true,retirementRows:retired.length,logicalFileCount:logical.length,originalBytesVerified:true,pendingOriginalRefused:true,completeBackup:false,productionAccepted:false};
 }finally{browserReader?.dispose();inventoryBuilder?.dispose();await originals?.close();await custody?.close();}
}
