import {customerDate,customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';

function check(value:unknown):asserts value{if(!value)throw Error('STATEMENT_RECONCILIATION_REVIEW_REQUIRED');}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const aggregate=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,29})$/.test(value);
function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&sha(value.sha256));return {reference:value.reference,sha256:value.sha256};}
const key=(kind:string,movementId:string|null,reference:string|null,hash:string|null)=>JSON.stringify([kind,movementId,reference,hash]);
function unique(keys:string[]){check(new Set(keys).size===keys.length);}
function openingAllocations(value:unknown){
 check(Array.isArray(value)&&value.length<=10000&&new TextEncoder().encode(JSON.stringify(value)).length<=1048576);
 const rows=value.map((row:unknown)=>{check(exact(row,['statementRowId','reference','sha256','signedCents'])&&customerUuid(row.statementRowId)&&moneyChannelCents(row.signedCents)&&row.signedCents!=='0');return {statementRowId:row.statementRowId,...document({reference:row.reference,sha256:row.sha256}),signedCents:row.signedCents};});
 unique(rows.map(row=>JSON.stringify([row.statementRowId,row.reference,row.sha256])));return rows;
}
function timingEvidence(value:unknown){
 check(Array.isArray(value)&&value.length<=1040&&new TextEncoder().encode(JSON.stringify(value)).length<=131072);
 const rows=value.map((row:unknown)=>{
  check(exact(row,['kind','movementId','expectedClearOn','reason'])||exact(row,['kind','reference','sha256','expectedClearOn','reason']));
  check(customerDate(row.expectedClearOn)&&financeAccountReviewReason(row.reason));
  if(row.kind==='movement'){check(customerUuid(row.movementId));return {kind:'movement' as const,movementId:row.movementId,expectedClearOn:row.expectedClearOn,reason:row.reason};}
  check(row.kind==='opening');return {kind:'opening' as const,...document({reference:row.reference,sha256:row.sha256}),expectedClearOn:row.expectedClearOn,reason:row.reason};
 });
 unique(rows.map(row=>row.kind==='movement'?key(row.kind,row.movementId,null,null):key(row.kind,null,row.reference,row.sha256)));return rows;
}
export function parseReconciliationReview(value:unknown){
 check(exact(value,['statementId','draftRevision','previousReconciliationId','openingAllocations','timingEvidence'])&&customerUuid(value.statementId)&&customerVersion(value.draftRevision)&&(value.previousReconciliationId===null||customerUuid(value.previousReconciliationId)));
 return {statementId:value.statementId,draftRevision:value.draftRevision,previousReconciliationId:value.previousReconciliationId,
  openingAllocations:openingAllocations(value.openingAllocations),timingEvidence:timingEvidence(value.timingEvidence)};
}
export type ReconciliationReview=ReturnType<typeof parseReconciliationReview>;
export function parseReconciliationReference(value:unknown){
 check(exact(value,['operationId','reconciliationId','statementId','recoveryEpoch'])&&customerUuid(value.operationId)&&customerUuid(value.reconciliationId)&&customerUuid(value.statementId)&&customerUuid(value.recoveryEpoch));
 return {operationId:value.operationId,reconciliationId:value.reconciliationId,statementId:value.statementId,recoveryEpoch:value.recoveryEpoch};
}
export type ReconciliationReference=ReturnType<typeof parseReconciliationReference>;
export function parseReconciliationApproval(value:unknown){
 check(exact(value,['reference','review','expectedGeneration','planSha256','reason'])&&customerVersion(value.expectedGeneration,true)&&BigInt(value.expectedGeneration)<9223372036854775807n&&sha(value.planSha256)&&financeAccountReviewReason(value.reason));
 const reference=parseReconciliationReference(value.reference),review=parseReconciliationReview(value.review);check(reference.statementId===review.statementId);
 return {reference,review,expectedGeneration:value.expectedGeneration,planSha256:value.planSha256,reason:value.reason};
}
export type ReconciliationApproval=ReturnType<typeof parseReconciliationApproval>;

const timingFields=['kind','movementId','reference','sha256','eventId','effectiveOn','signedCents','expectedClearOn','reason'] as const;
function timingRows(value:unknown,throughOn:string,supported:boolean){
 check(Array.isArray(value)&&value.length<=1040);
 const rows=value.map((row:unknown)=>{
  check(exact(row,timingFields)&&customerDate(row.effectiveOn)&&row.effectiveOn<=throughOn&&aggregate(row.signedCents)&&row.signedCents!=='0'
   &&(row.expectedClearOn===null&&row.reason===null&&!supported||customerDate(row.expectedClearOn)&&row.expectedClearOn>throughOn&&financeAccountReviewReason(row.reason)));
  const rest={effectiveOn:row.effectiveOn,signedCents:row.signedCents,expectedClearOn:row.expectedClearOn,reason:row.reason};
  if(row.kind==='movement'){check(customerUuid(row.movementId)&&customerUuid(row.eventId)&&row.reference===null&&row.sha256===null);return {kind:'movement' as const,movementId:row.movementId,eventId:row.eventId,reference:null,sha256:null,...rest};}
  check(row.kind==='opening'&&row.movementId===null&&row.eventId===null);return {kind:'opening' as const,movementId:null,eventId:null,...document({reference:row.reference,sha256:row.sha256}),...rest};
 });
 unique(rows.map(row=>key(row.kind,row.movementId,row.reference,row.sha256)));return rows;
}
const fields=['schemaVersion','scope','continuityKind','previousReconciliationId','previousPlanSha256','previousGeneration','previousClosingCents','previousThroughOn','carriedTimingSources',
 'businessId','statementId','accountId','channelVersionId','startsOn','endsOn','draftRevision','draftOperationId','fileSha256','rowsSha256','openingCents','closingCents','statementDifferenceCents',
 'cutoverId','openingApprovalId','openingSourceMaterialSha256','openingPlanSha256','openingChannelVersionId','openingBankEvidenceSha256','openingStockCents','openingTimingSources','ledgerSourceSha256',
 'bookCents','supportedOutstandingCents','bookDifferenceCents','timingItems','allocations','openingAllocations','checks','readyForApprovalReview','planSha256'] as const;
const checkFields=['opening_ties','statement_ties','rows_matched','timing_supported','book_ties','book_sources_tie','allocations_valid','notes_valid'] as const;
export function parseReconciliationPlan(value:unknown,businessId:string,input:ReconciliationReview){
 const requested=parseReconciliationReview(input);
 check(exact(value,fields)&&value.schemaVersion===3&&value.scope==='continuous_dedicated_statement_review'&&customerUuid(businessId)&&value.businessId===businessId
  &&value.statementId===requested.statementId&&value.draftRevision===requested.draftRevision&&value.previousReconciliationId===requested.previousReconciliationId
  &&customerUuid(value.accountId)&&customerUuid(value.channelVersionId)&&customerUuid(value.draftOperationId)&&customerDate(value.startsOn)&&customerDate(value.endsOn)&&value.startsOn<=value.endsOn
  &&moneyChannelCents(value.openingCents)&&moneyChannelCents(value.closingCents)&&aggregate(value.statementDifferenceCents)&&aggregate(value.openingStockCents)&&aggregate(value.bookCents)&&aggregate(value.supportedOutstandingCents)&&aggregate(value.bookDifferenceCents)
  &&customerUuid(value.cutoverId)&&customerUuid(value.openingApprovalId)&&customerUuid(value.openingChannelVersionId)
  &&['fileSha256','rowsSha256','openingSourceMaterialSha256','openingPlanSha256','openingBankEvidenceSha256','ledgerSourceSha256','planSha256'].every(field=>sha(value[field]))
  &&exact(value.checks,checkFields)&&Object.values(value.checks).every(flag=>typeof flag==='boolean')&&typeof value.readyForApprovalReview==='boolean');
 const rawChecks=value.checks,controls=Object.fromEntries(checkFields.map(field=>[field,rawChecks[field]])) as Record<typeof checkFields[number],boolean>;
 check(value.readyForApprovalReview===Object.values(controls).every(Boolean));
 check(Array.isArray(value.openingTimingSources)&&value.openingTimingSources.length<=40);
 const openingTimingSources=value.openingTimingSources.map((row:unknown)=>{check(exact(row,['reference','sha256','cents'])&&moneyChannelCents(row.cents)&&row.cents!=='0');return {...document({reference:row.reference,sha256:row.sha256}),cents:row.cents};});
 unique(openingTimingSources.map(row=>key('opening',null,row.reference,row.sha256)));
 const carriedTimingSources=timingRows(value.carriedTimingSources,value.previousThroughOn===null?value.endsOn:String(value.previousThroughOn),true);
 if(requested.previousReconciliationId===null){
  check(value.continuityKind==='initial'&&value.previousPlanSha256===null&&value.previousGeneration===null&&value.previousClosingCents===null&&value.previousThroughOn===null&&carriedTimingSources.length===0);
  if(controls.opening_ties)check(BigInt(value.openingStockCents)===BigInt(value.openingCents)+openingTimingSources.reduce((sum,row)=>sum+BigInt(row.cents),0n));
 }else{
  check(value.continuityKind==='continuing'&&sha(value.previousPlanSha256)&&customerVersion(value.previousGeneration)&&moneyChannelCents(value.previousClosingCents)&&customerDate(value.previousThroughOn)
   &&new Date(Date.parse(value.previousThroughOn+'T00:00:00.000Z')+86400000).toISOString().slice(0,10)===value.startsOn);
  if(controls.opening_ties)check(value.openingCents===value.previousClosingCents);
 }
 const timingItems=timingRows(value.timingItems,value.endsOn,false),expectedNotes=new Map(requested.timingEvidence.map(row=>[row.kind==='movement'?key(row.kind,row.movementId,null,null):key(row.kind,null,row.reference,row.sha256),row]));
 for(const row of timingItems){const note=expectedNotes.get(key(row.kind,row.movementId,row.reference,row.sha256));check(note?row.expectedClearOn===note.expectedClearOn&&row.reason===note.reason:row.expectedClearOn===null&&row.reason===null);}
 const supported=timingItems.reduce((sum,row)=>sum+(row.expectedClearOn===null?0n:BigInt(row.signedCents)),0n);
 check(supported===BigInt(value.supportedOutstandingCents)&&BigInt(value.bookCents)-BigInt(value.closingCents)-supported===BigInt(value.bookDifferenceCents)
  &&controls.book_ties===(value.bookDifferenceCents==='0')&&controls.statement_ties===(value.statementDifferenceCents==='0')&&controls.timing_supported===timingItems.every(row=>row.expectedClearOn!==null));
 if(controls.notes_valid)check(requested.timingEvidence.length===timingItems.filter(row=>row.expectedClearOn!==null).length);
 check(Array.isArray(value.allocations)&&value.allocations.length<=200);
 const allocations=value.allocations.map((row:unknown)=>{check(exact(row,['statementRowId','movementId','signedCents'])&&customerUuid(row.statementRowId)&&customerUuid(row.movementId)&&moneyChannelCents(row.signedCents)&&row.signedCents!=='0');return {statementRowId:row.statementRowId,movementId:row.movementId,signedCents:row.signedCents};});
 unique(allocations.map(row=>JSON.stringify([row.statementRowId,row.movementId])));
 const parsedOpening=openingAllocations(value.openingAllocations),normalize=(rows:typeof parsedOpening)=>rows.map(row=>JSON.stringify([row.statementRowId,row.reference,row.sha256,row.signedCents])).sort();
 check(JSON.stringify(normalize(parsedOpening))===JSON.stringify(normalize(requested.openingAllocations)));
 if(controls.allocations_valid){
  const available=new Map((requested.previousReconciliationId===null?openingTimingSources.map(row=>({reference:row.reference,sha256:row.sha256,signedCents:row.cents})):carriedTimingSources.filter(row=>row.kind==='opening')).map(row=>[key('opening',null,row.reference,row.sha256),BigInt(row.signedCents)]));
  const used=new Map<string,bigint>();for(const row of parsedOpening){const id=key('opening',null,row.reference,row.sha256),capacity=available.get(id),amount=BigInt(row.signedCents);check(capacity!==undefined&&amount*capacity>0n);used.set(id,(used.get(id)??0n)+amount);}
  for(const[id,amount]of used){const capacity=available.get(id)!;check(amount*capacity>0n&&(capacity>0n?amount<=capacity:amount>=capacity));}
 }
 return {...value,schemaVersion:3 as const,scope:'continuous_dedicated_statement_review' as const,checks:controls,readyForApprovalReview:value.readyForApprovalReview,
  planSha256:String(value.planSha256),bookCents:value.bookCents,supportedOutstandingCents:value.supportedOutstandingCents,bookDifferenceCents:value.bookDifferenceCents,
  openingTimingSources,carriedTimingSources,timingItems,allocations,openingAllocations:parsedOpening};
}
export type ReconciliationPlan=ReturnType<typeof parseReconciliationPlan>;

export function parseReconciliationReceipt(value:unknown,businessId:string,statementId:string){
 check(exact(value,['schemaVersion','businessId','accountId','statementId','reconciliationId','generation','draftRevision','operationId','approvedBy','approvedAt','planSha256'])
  &&value.schemaVersion===1&&customerUuid(businessId)&&value.businessId===businessId&&customerUuid(statementId)&&value.statementId===statementId&&customerUuid(value.accountId)&&customerUuid(value.reconciliationId)
  &&customerVersion(value.generation)&&customerVersion(value.draftRevision)&&customerUuid(value.operationId)&&customerUuid(value.approvedBy)&&customerInstant(value.approvedAt)&&sha(value.planSha256));
 return {schemaVersion:1 as const,businessId,accountId:value.accountId,statementId,reconciliationId:value.reconciliationId,generation:value.generation,draftRevision:value.draftRevision,operationId:value.operationId,approvedBy:value.approvedBy,approvedAt:value.approvedAt,planSha256:value.planSha256};
}
export function parseReconciliationOutcome(value:unknown,businessId:string,reference:ReconciliationReference,approval?:ReconciliationApproval,actorId?:string){
 const sent=parseReconciliationReference(reference);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return {state:'conflict' as const,reason:'operation' as const};
 if(!approval&&exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return {state:value.state};
 check(exact(value,['state','receipt'])&&value.state==='committed');const receipt=parseReconciliationReceipt(value.receipt,businessId,sent.statementId);
 check(receipt.operationId===sent.operationId&&receipt.reconciliationId===sent.reconciliationId);
 if(approval)check(receipt.generation===String(BigInt(approval.expectedGeneration)+1n)&&receipt.draftRevision===approval.review.draftRevision&&receipt.planSha256===approval.planSha256);
 if(actorId)check(receipt.approvedBy===actorId);
 return {state:'committed' as const,receipt};
}
export function parseReconciliationCurrent(value:unknown,businessId:string,statementId:string){
 if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
 check((exact(value,['state','receipt','currentPlanSha256'])||exact(value,['state','receipt','currentPlanSha256','reason']))&&(value.state==='current'||value.state==='needs_review'));
 const receipt=parseReconciliationReceipt(value.receipt,businessId,statementId);
 if('reason' in value){check(value.state==='needs_review'&&value.reason==='ancestor'&&value.currentPlanSha256===null);return {state:'needs_review' as const,receipt,currentPlanSha256:null,reason:'ancestor' as const};}
 check(sha(value.currentPlanSha256)&&(value.state==='current'?value.currentPlanSha256===receipt.planSha256:value.currentPlanSha256!==receipt.planSha256));
 return {state:value.state,receipt,currentPlanSha256:value.currentPlanSha256};
}
export const reconciliationRefusals=[
 'STATEMENT_RECONCILIATION_REVIEW_REQUIRED','STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED','STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED','STATEMENT_RECONCILIATION_NEEDS_REVIEW','STATEMENT_RECONCILIATION_PLAN_CHANGED','STATEMENT_RECONCILIATION_GENERATION_CHANGED',
 'STATEMENT_RECONCILIATION_ALREADY_CURRENT','STATEMENT_RECONCILIATION_CONTIGUOUS_INTERVAL_REQUIRED','STATEMENT_RECONCILIATION_PREVIOUS_REQUIRED','STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED','STATEMENT_RECONCILIATION_OVERLAPPING_APPROVAL','STATEMENT_RECONCILIATION_CHAIN_LIMIT',
 'STATEMENT_RECONCILIATION_WORKSPACE_REQUIRED','STATEMENT_RECONCILIATION_CURSOR_REQUIRED','STATEMENT_RECONCILIATION_PREVIOUS_AMBIGUOUS',
 'OPENING_RECONCILIATION_INPUT_REQUIRED','OPENING_RECONCILIATION_ALLOCATION_REQUIRED','OPENING_RECONCILIATION_TIMING_REQUIRED','OPENING_RECONCILIATION_DUPLICATE_SOURCE','OPENING_RECONCILIATION_FIRST_INTERVAL_REQUIRED','OPENING_RECONCILIATION_BANK_SOURCE_REQUIRED','OPENING_RECONCILIATION_SOURCE_LIMIT',
] as const;
