import {customerDate,customerUuid} from '../customer/customer-contract';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge';
import {parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from '../bookkeeping/capital-recognition-contract';
import {parseUnclassifiedCapitalReviewSource} from './unclassified-capital-review-source';
export class CapitalRecognitionEntryError extends Error{readonly field:string;constructor(field:string,message:string){super(message);this.name='CapitalRecognitionEntryError';this.field=field;}}
export function parseCapitalRecognitionReviewSource(value:unknown,business:string,epoch:string,originId:string){
 const source=parseUnclassifiedCapitalReviewSource(value,business,epoch,originId),raw=value as {revision:string;entries:unknown[];capacity:{residualCents:string}},entries=raw.entries.map((entry,index)=>{
  const body=parseCapitalRecognitionRequest((entry as {body:unknown}).body,business),outcome=parseCapitalRecognitionOutcome({state:'committed',receipt:entry},body);
  if(outcome.state!=='committed'||body.originId!==originId||body.expectedRevision!==String(index)||(source.origin.cause==='fixed_asset')!==(body.kind==='depreciation'))throw Error('CAPITAL_RECOGNITION_SOURCE_REQUIRED');return outcome.receipt;
 });
 const first=entries.find(entry=>entry.body.action==='post')?.body.review??null;
 return Object.freeze({...source,revision:raw.revision,residualCents:raw.capacity.residualCents,entries:Object.freeze(entries),firstReview:first});
}
export type CapitalRecognitionReviewSource=ReturnType<typeof parseCapitalRecognitionReviewSource>;
type Input=Readonly<{itemId:string;action:'post'|'reverse';cents:string;effectiveOn:string;startsOn:string;throughOn:string;reversesId:string;residualCents:string;method:string;usefulLifeMonths:string;policyVersion:string;categoryPurpose:string;reason:string;calculationEvidence:Readonly<{reference:string;sha256:string}>}>;
type Mapping=Readonly<{id:string;purpose:string|null}>;
export function prepareManualCapitalRecognition(source:CapitalRecognitionReviewSource,input:Input,authority:Readonly<{businessId:string;recoveryEpoch:string;expectedGeneration:string;expense:Mapping;control:Mapping;operationId:string;recognitionId:string}>){
 function fail(field:string,message:string):never{throw new CapitalRecognitionEntryError(field,message);}
 const origin=source.origin,depreciation=origin.cause==='fixed_asset',kind=depreciation?'depreciation':'prepaid_release';
 if(origin.businessId!==authority.businessId||origin.itemId!==input.itemId||!customerUuid(authority.recoveryEpoch))fail('recognition-origin','Choose an equipment or prepaid cost from this withdrawal.');
 if(!isFinanceCents(input.cents)||input.cents==='0')fail('recognition-amount','Enter a positive reviewed amount.');
 if(!customerDate(input.effectiveOn)||input.effectiveOn<origin.effectiveOn)fail('recognition-on','Use an open-period date on or after the original cost.');
 let startsOn=input.startsOn,throughOn=input.throughOn,expenseMappingId=authority.expense.id,controlMappingId=authority.control.id,categoryPurpose:string|null=depreciation?null:input.categoryPurpose,reversesId:string|null=null,originalSourceSha256:string|null=null;
 let review={basisCents:source.basisCents,residualCents:depreciation?input.residualCents:null,method:depreciation?input.method||null:null,usefulLifeMonths:depreciation?input.usefulLifeMonths||null:null,policyVersion:input.policyVersion,calculationEvidence:input.calculationEvidence};
 if(input.action==='reverse'){
  const original=source.entries.find(entry=>entry.recognitionId===input.reversesId&&entry.body.action==='post');if(!original)fail('recognition-reversal','Choose a recorded recognition that can still be corrected.');
  const reversed=source.entries.filter(entry=>entry.body.action==='reverse'&&entry.body.reversesId===input.reversesId).reduce((sum,entry)=>sum+BigInt(entry.body.cents),0n);
  if(BigInt(input.cents)>BigInt(original.body.cents)-reversed)fail('recognition-amount','The correction exceeds the amount still recognized by this entry.');
  if(input.effectiveOn<original.body.effectiveOn)fail('recognition-on','The correction date cannot precede the original recognition.');
  ({startsOn,throughOn,expenseMappingId,controlMappingId,categoryPurpose}=original.body);review=original.body.review;reversesId=original.recognitionId;originalSourceSha256=original.sourceSha256;
 }else{
  if(!customerDate(startsOn)||!customerDate(throughOn)||startsOn>throughOn||throughOn>input.effectiveOn)fail('recognition-through','Use a valid interval ending no later than the recognition date.');
  if(depreciation){
   if(!origin.schedule.placedInServiceOn)fail('recognition-origin','This equipment has no established in-service date. Review its original cost record before recognizing depreciation.');
   if(startsOn<origin.schedule.placedInServiceOn)fail('recognition-start','The interval cannot start before the established in-service date.');
   if(!isFinanceCents(input.residualCents)||BigInt(input.residualCents)>BigInt(source.basisCents))fail('recognition-residual','Enter the reviewed residual value explicitly, including zero when approved.');
   if(origin.schedule.residualCents!==null&&input.residualCents!==origin.schedule.residualCents)fail('recognition-residual','Keep the residual value approved with the original cost.');
   if(BigInt(input.cents)>BigInt(source.basisCents)-BigInt(source.recognizedCents)-BigInt(input.residualCents))fail('recognition-amount','The amount exceeds remaining basis after the reviewed residual value.');
  }else if(startsOn<origin.schedule.benefitStartsOn!||throughOn>origin.schedule.benefitThroughOn!)fail('recognition-through','Keep the interval inside the recorded benefit dates.');
  if(BigInt(input.cents)>BigInt(source.availableCents))fail('recognition-amount','The amount exceeds the latest remaining unrecognized basis.');
  if(source.firstReview&&(['residualCents','method','usefulLifeMonths','policyVersion'] as const).some(key=>review[key]!==source.firstReview![key]))fail('recognition-policy','Keep the policy already used for this cost; a policy change requires a separate review.');
  if(authority.expense.purpose!==(depreciation?'depreciation_expense':input.categoryPurpose)||authority.control.purpose!==(depreciation?'accumulated_depreciation':'prepaid')||!depreciation&&authority.control.id!==origin.mappingId)fail('recognition-category','The dated expense and control mappings do not match this cost.');
 }
 try{return parseCapitalRecognitionRequest({schemaVersion:1,businessId:authority.businessId,reference:{operationId:authority.operationId,recoveryEpoch:authority.recoveryEpoch,recognitionId:authority.recognitionId},originId:origin.reference.resolutionId,kind,action:input.action,cents:input.cents,effectiveOn:input.effectiveOn,startsOn,throughOn,expectedGeneration:authority.expectedGeneration,expectedRevision:source.revision,historySha256:source.sourceSha256,expenseMappingId,controlMappingId,categoryPurpose,reversesId,originalSourceSha256,review,reason:input.reason},authority.businessId);}catch(error){if(error instanceof CapitalRecognitionEntryError)throw error;fail('recognition-policy','Check the reviewed policy, optional method and useful life, calculation evidence and reason.');}
}
