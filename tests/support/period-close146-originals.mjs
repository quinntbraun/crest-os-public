// Real retained document commands and image validation; SQL authority fixture.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import sharp from 'sharp';
import {validateImage} from '../../src/files/image-validation.ts';
import {createOpeningDocumentWorkflow} from '../../src/bookkeeping/opening-document-workflow.ts';
import {command} from './invoice-outstanding-fixture.mjs';
import {createExportOriginalReader} from '../../src/security/source-export-original-reader.ts';
import {createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {privateWorkspace,keyPair,run} from './recovery-drill.mjs';
import {exerciseRecoveryOriginalArchive} from './recovery-original-archive-fixture.mjs';
import {spawn} from 'node:child_process';
import {realpath,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function publishPeriodClose146Original({sandbox,target,finance,owner,pixelSize=8}){
 const worker=await sandbox.connect(target);await worker.query('SET ROLE crest_supplier_bill_document_worker');
 assert([1,8].includes(pixelSize));const bytes=await sharp({create:{width:pixelSize,height:pixelSize,channels:3,background:'#163b46'}}).png().toBuffer(),id=randomUUID(),reference='Synthetic count146 supporting original';
 const reserved=await command(finance,'reserve_fictional_opening_document',[...owner.auth(),owner.epoch,randomUUID(),id,reference,sha(bytes),'image/png',bytes.length]);assert.equal(reserved.state,'committed');
 const reservation=reserved.receipt.reservation,files=new Map([[reservation.stagingKey,Buffer.from(bytes)]]);
 const write=async input=>{assert(!files.has(input.key));assert.equal(sha(input.bytes),input.sha256);files.set(input.key,Buffer.from(input.bytes));return {key:input.key,byteSize:input.bytes.length,sha256:input.sha256};};
 const objects={intakeStore:{async readStaging(key,length){const value=Buffer.from(files.get(key));assert.equal(value.length,length);return {bytes:value,byteSize:length,sha256:sha(value)};},writeOriginalCandidate:write,writePreviewCandidate:write},async issueReservedUpload(input){return {forUpload:()=>({key:input.stagingKey})};},async readAvailable(_binding,candidate,variant){return {forResponse:()=>Buffer.from(files.get(candidate[variant].key))};}};
 const flow=createOpeningDocumentWorkflow({async read(){return command(worker,'read_fictional_opening_document',[...owner.auth(),id]);},async authorizeWrite(_credential,_business,epoch,document){return command(worker,'authorize_fictional_opening_document_write',[...owner.auth(),epoch,document]);},async publish(_credential,binding,candidate){return command(worker,'publish_fictional_opening_document',[...owner.auth(),binding.recoveryEpoch,binding.operationId,binding.documentId,candidate]);}},objects,{validate:validateImage});
 const published=await flow.prepareAndPublish('synthetic SQL authority',owner.business,id,randomUUID(),new AbortController().signal);assert.equal(published.candidate.original.sha256,sha(bytes));assert(files.has(reservation.previewKey));
 return {id,reference,sha256:sha(bytes),bytes,preview:Buffer.from(files.get(reservation.previewKey)),files,reservation};
}
export async function downloadPeriodClose146Original({web,admin,owner,job,generationId,original}){
 let audit,downloaded;
 const access={read:async(_credential,request)=>({actorId:owner.actor,record:await command(web,'read_source_export_original',[...owner.auth(),request.exportJobId,request.generationId,request.kind,request.attachmentId])}),record:async(_credential,request,permit)=>{audit=await command(web,'record_source_export_original_access',[...owner.auth(),request.exportJobId,request.generationId,request.kind,request.attachmentId,JSON.stringify(permit)]);return audit;}};
 const read=async input=>{assert.equal(input.sha256,original.sha256);downloaded=Buffer.from(original.files.get(input.key));return downloaded;},reader=createExportOriginalReader(owner.business,access,{expense_receipt:read,supplier_document:read,condition_photo:read});
 let delivered=false;await reader.deliver('synthetic SQL authority',{exportJobId:job,generationId,kind:'supplier_document',attachmentId:original.id},new AbortController().signal,async value=>{
  assert.equal(value.header.sourceSchemaVersion,146);assert.equal(audit.state,'authorized_handoff');assert.equal((await admin.query('SELECT state FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,audit.operationId])).rows[0].state,'committed');assert.deepEqual(Buffer.from(value.bytes),original.bytes);delivered=true;
 });assert(delivered);assert(downloaded.every(byte=>byte===0));
 await assert.rejects(command(web,'read_source_export_original',[...owner.auth(),job,generationId,'supplier_document',randomUUID()]),{message:'CREST_ORIGINAL_OUTSIDE_SNAPSHOT'});
 return {auditedOriginalDelivered:true,originalBytes:original.bytes.length,temporaryPlaintextCleared:true,outsideSnapshotRefused:true};
}
export async function recoverPeriodClose146Originals({inventory,original,registrySha256}){
 const workspace=await privateWorkspace(),age=fileURLToPath(new URL('../../.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url));
 try{
  const keys=await keyPair(workspace),encrypt=createRecoveryFileEncryption((name,args,environment)=>{assert.equal(name,'age');return spawn(age,args,{env:environment,stdio:['pipe','pipe','pipe'],windowsHide:true});});
  const input={inventory,workspace,recipient:keys.recipient,bytes:original.bytes,preview:original.preview,encrypt,decrypt:cipher=>run(age,['--decrypt','--identity',keys.path],{input:cipher}),dataConfiguration:{sourceSchemaVersion:146,migrationRegistrySha256:registrySha256},identityFile:keys.path};
  await exerciseRecoveryOriginalArchive({...input,mode:'normal'});
  await exerciseRecoveryOriginalArchive({...input,mode:'corrupt'});
  return {encryptedPublishedObjects:inventory.objects.length,versionPinnedVaultReadback:true,independentDecryptionExact:true,corruptSourceRefused:true,productionStorageAcceptance:false,windowsDurableJournalAcceptance:false,restoredApplication:false};
 }finally{assert.equal(await realpath(workspace),workspace);await rm(workspace,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
}
