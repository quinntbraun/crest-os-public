import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant,customerUuid} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {parseCustodyEvidenceOrderBinding} from './ordered-custody-review.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_COMPONENT_HISTORY_REQUIRED');}
// The existing source verifier proves each retained operation and its domain
// history. Bind receipts embedded in the historical close back to those exact
// originals as well; a valid hash on a copied snapshot alone is insufficient.
// This does not reconstruct historical inventory completeness or mutable views.
export function verifyPeriodClosingComponentReceipts(components:unknown,businessId:string,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(customerUuid(businessId)&&customerInstant(closedAt));
 const pending:Array<{value:unknown;receipt:boolean}>=[{value:components,receipt:false}],seen=new Set<string>();let receiptCount=0,referenceCount=0;
 while(pending.length){
  const {value,receipt}=pending.pop()!;if(value===null||typeof value!=='object')continue;
  if(Array.isArray(value)){for(const child of value)pending.push({value:child,receipt:false});continue;}
  const row=value as Record<string,unknown>;
  if(row.profile==='crest.custody-review-evidence-order.v1')require(Object.hasOwn(row,'operationId'));
  if(Object.hasOwn(row,'operationId')){
   require(customerUuid(row.operationId));const op=operations.get(row.operationId);require(op&&op.business_id===businessId&&op.state==='committed'&&customerInstant(op.committed_at)&&op.committed_at<=closedAt);referenceCount++;
   const fullReceipt=receipt||Object.hasOwn(row,'businessId')&&(Object.hasOwn(row,'schemaVersion')||Object.hasOwn(row,'profile')||Object.hasOwn(row,'recordedAt'));
   if(row.profile==='crest.custody-review-evidence-order.v1'){
    // This exact typed marker is a reference to a receipt, not that receipt's
    // result body. Full source verification separately proves order membership.
    require(!receipt&&(row.reviewKind==='initial'||row.reviewKind==='interval')&&customerUuid(row.reviewId)&&customerUuid(row.recoveryEpoch)&&typeof op.result==='string');
    require(op.command_type===(row.reviewKind==='initial'?'finance.owner.custody_initial.record':'finance.owner.custody_interval.record')&&op.recovery_epoch===row.recoveryEpoch);
    const original=parseRecoveryJson(op.result) as Record<string,unknown>;require(original&&typeof original==='object'&&!Array.isArray(original)&&original.schemaVersion===1&&original.businessId===businessId&&original.operationId===row.operationId&&original.reviewId===row.reviewId&&original.recoveryEpoch===row.recoveryEpoch);
    const body=original.body as Record<string,unknown>,source=original.sourceSnapshot as Record<string,unknown>;require(body&&typeof body==='object'&&source&&typeof source==='object'&&typeof source.sourceInventorySha256==='string');const interval=body.interval as Record<string,unknown>;require(interval&&typeof interval==='object'&&customerUuid(interval.channelId));
    const reference={operationId:row.operationId,reviewId:row.reviewId,recoveryEpoch:row.recoveryEpoch};require(isDeepStrictEqual(body.reference,reference));
    parseCustodyEvidenceOrderBinding(row,businessId,row.reviewKind,reference,interval.channelId,source.sourceInventorySha256);
   }else if(fullReceipt){
    require(row.businessId===businessId&&typeof op.result==='string');const original=parseRecoveryJson(op.result);
    const wrapped=op.command_type==='bookkeeping.expense.save'?{schemaVersion:1,expense:row}:op.command_type==='bookkeeping.supplier_bill.save'?{schemaVersion:1,draft:row}:op.command_type==='bookkeeping.receipt.reserve'||op.command_type==='bookkeeping.receipt.publish'?{schemaVersion:1,record:row}:row;
    require(isDeepStrictEqual(original,wrapped));seen.add(row.operationId);receiptCount++;
   }
  }else require(!receipt);
  for(const [key,child]of Object.entries(row))if(child!==null&&typeof child==='object')pending.push({value:child,receipt:key==='receipt'});
 }
 return Object.freeze({embeddedReceiptCount:receiptCount,distinctReceiptOperations:seen.size,operationReferenceCount:referenceCount,embeddedReceiptsMatchRetainedOperations:true as const,historicalInventoryCompletenessVerified:false as const});
}
