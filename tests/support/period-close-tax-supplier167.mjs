import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {validateImage} from '../../src/files/image-validation.ts';
export async function seedCloseTaxSupplier167({sandbox,target,admin,finance,owner,directory,requestedOn}){
 const epoch=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0].active_epoch,mutate=()=>[...owner.auth(),epoch,randomUUID()];
 async function call(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args)).rows[0].result;}
 async function commit(client,name,args){const r=await call(client,name,args);assert.equal(r.state,'committed');return r.receipt;}
 const billId=randomUUID(),document='SYN-TAX-P14-'+randomUUID(),dueOn=(await admin.query('SELECT ($1::date+1)::text AS day',[requestedOn])).rows[0].day;
 await commit(finance,'save_fictional_supplier_bill_draft',[...mutate(),billId,'0',{incurredOn:requestedOn,dueOn,unknownDueReason:null,vendor:'Synthetic tax-source supplier',unknownVendorReason:null,documentReference:document,grossCents:'41',purchaseTaxCents:'2',purpose:'Synthetic current supplier purchase-tax source',missingReceiptReason:'Synthetic original awaiting validated publication',splits:[{category:'software',grossCents:'41'}],changeReason:null}]);
 const bytes=await sharp({create:{width:23,height:17,channels:3,background:'#385b72'}}).png().toBuffer(),validated=await validateImage(bytes,'image/png'),originalId=randomUUID(),reserved=await commit(finance,'reserve_fictional_supplier_original',[...mutate(),originalId,billId,'1','image/png',bytes.length]),reservation=reserved.reservation,{bytes:previewBytes,...previewMetadata}=validated.preview,candidate={status:'PrivateValidatedCandidate',validationVersion:validated.validationVersion,source:validated.source,original:{key:reservation.originalKey,byteSize:bytes.length,sha256:validated.source.sha256},preview:{...previewMetadata,key:reservation.previewKey}};
 assert.equal(createHash('sha256').update(previewBytes).digest('hex'),candidate.preview.sha256);assert.equal((await call(finance,'authorize_fictional_supplier_original_write',[...owner.auth(),epoch,originalId])).state,'ready');await writeFile(directory+'/synthetic-tax-supplier.png',bytes);
 const worker=await sandbox.connect(target);try{await worker.query('SET ROLE crest_supplier_bill_document_worker');await commit(worker,'publish_fictional_supplier_original',[...mutate(),originalId,billId,'1',candidate]);}finally{await worker.end();}
 const reason='Synthetic original supplier included purchase tax reviewed',plan=await call(finance,'review_fictional_supplier_payable',[...owner.auth(),billId,'1',document,validated.source.sha256,'verified_nonrecoverable',reason]);assert.equal(plan.state,'entry_preview');await commit(finance,'post_fictional_supplier_payable',[...mutate(),randomUUID(),billId,'1',originalId,'verified_nonrecoverable',reason,plan.planSha256,[],null]);return {genuineDraftOriginalWorkerReviewAndPosting:true,syntheticTaxCents:'2'};
}
