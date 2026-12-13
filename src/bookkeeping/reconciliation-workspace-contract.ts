import {customerDate,customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';
import {parseStatementMatchDraftReceipt} from './statement-match-draft-contract.ts';
import {parseReconciliationReceipt,parseReconciliationCurrent,parseReconciliationReview} from './statement-reconciliation-contract.ts';
function check(value:unknown):asserts value{if(!value)throw Error('STATEMENT_RECONCILIATION_WORKSPACE_REQUIRED');}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,29})$/.test(value);
const label=(value:unknown,max=200):value is string=>financeAccountReviewReason(value)&&[...value].length<=max;
const preparationStates=['initial','continuing','opening_required','previous_required','ancestor_review_required','bank_source_required'] as const;
export function parseReconciliationStatements(value:unknown,businessId:string,afterStatementId:string|null){
 check(customerUuid(businessId)&&(afterStatementId===null||customerUuid(afterStatementId))&&exact(value,['schemaVersion','businessId','afterStatementId','hasMore','rows'])&&value.schemaVersion===1&&value.businessId===businessId&&value.afterStatementId===afterStatementId&&typeof value.hasMore==='boolean'&&Array.isArray(value.rows)&&value.rows.length<=40&&(!value.hasMore||value.rows.length===40));
 const rows=value.rows.map((row:unknown)=>{
  check(exact(row,['statementId','accountId','accountCode','accountName','channelLabel','maskedSuffix','startsOn','endsOn','openingCents','closingCents','statementDifferenceCents','rowCount','approval'])
   &&customerUuid(row.statementId)&&row.statementId!==afterStatementId&&customerUuid(row.accountId)&&label(row.accountCode,64)&&label(row.accountName)&&label(row.channelLabel)&&typeof row.maskedSuffix==='string'&&/^[A-Z0-9]{4}$/.test(row.maskedSuffix)
   &&customerDate(row.startsOn)&&customerDate(row.endsOn)&&row.startsOn<=row.endsOn&&moneyChannelCents(row.openingCents)&&moneyChannelCents(row.closingCents)&&amount(row.statementDifferenceCents)&&typeof row.rowCount==='number'&&Number.isInteger(row.rowCount)&&row.rowCount>=0&&row.rowCount<=10000);
  const approval=row.approval===null?null:parseReconciliationReceipt(row.approval,businessId,row.statementId);if(approval)check(approval.accountId===row.accountId);
  return {...row,statementId:row.statementId,accountId:row.accountId,accountCode:row.accountCode,accountName:row.accountName,channelLabel:row.channelLabel,maskedSuffix:row.maskedSuffix,startsOn:row.startsOn,endsOn:row.endsOn,openingCents:row.openingCents,closingCents:row.closingCents,statementDifferenceCents:row.statementDifferenceCents,rowCount:row.rowCount,approval};
 });
 check(new Set(rows.map(row=>row.statementId)).size===rows.length);for(let i=1;i<rows.length;i++){const prior=rows[i-1]!,row=rows[i]!;check([prior.endsOn,prior.startsOn,prior.statementId].join('/')>[row.endsOn,row.startsOn,row.statementId].join('/'));}
 return {schemaVersion:1 as const,businessId,afterStatementId,hasMore:value.hasMore,rows};
}
export function parseReconciliationWorkspace(value:unknown,businessId:string,statementId:string){
 check(customerUuid(businessId)&&customerUuid(statementId));if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
 check(exact(value,['state','schemaVersion','businessId','observedAt','statement','account','accountGeneration','draft','preparation','sources','rows','ordinaryMatchesSupported','current','history','historyHasMore','savedReview'])&&value.state==='loaded'&&value.schemaVersion===1&&value.businessId===businessId&&customerInstant(value.observedAt)&&customerVersion(value.accountGeneration,true)&&typeof value.ordinaryMatchesSupported==='boolean'&&typeof value.historyHasMore==='boolean');
 const s=value.statement,a=value.account,p=value.preparation;
 check(exact(s,['statementId','accountId','channelVersionId','startsOn','endsOn','openingCents','closingCents','statementDifferenceCents','rowCount','fileSha256','rowsSha256','dateConvention','completenessEvidence'])
  &&s.statementId===statementId&&customerUuid(s.accountId)&&customerUuid(s.channelVersionId)&&customerDate(s.startsOn)&&customerDate(s.endsOn)&&s.startsOn<=s.endsOn&&moneyChannelCents(s.openingCents)&&moneyChannelCents(s.closingCents)&&amount(s.statementDifferenceCents)
  &&typeof s.rowCount==='number'&&Number.isInteger(s.rowCount)&&s.rowCount>=0&&s.rowCount<=10000&&sha(s.fileSha256)&&sha(s.rowsSha256)&&financeAccountReviewReason(s.dateConvention)&&financeAccountReviewReason(s.completenessEvidence));
 check(exact(a,['accountId','code','name','channelLabel','maskedSuffix'])&&a.accountId===s.accountId&&label(a.code,64)&&label(a.name)&&label(a.channelLabel)&&typeof a.maskedSuffix==='string'&&/^[A-Z0-9]{4}$/.test(a.maskedSuffix));
 const startsOn=s.startsOn,endsOn=s.endsOn;
 check(exact(p,['state','previous','previousThroughOn','previousClosingCents'])&&preparationStates.includes(p.state as typeof preparationStates[number]));const preparationState=p.state as typeof preparationStates[number];
 let previous:ReturnType<typeof parseReconciliationReceipt>|null=null;
 if(preparationState==='continuing'||preparationState==='ancestor_review_required'){
  check(p.previous&&typeof p.previous==='object'&&'statementId' in p.previous&&customerUuid(p.previous.statementId));previous=parseReconciliationReceipt(p.previous,businessId,p.previous.statementId);
  check(previous.accountId===s.accountId&&previous.statementId!==statementId&&customerDate(p.previousThroughOn)&&moneyChannelCents(p.previousClosingCents)&&new Date(Date.parse(p.previousThroughOn+'T00:00:00.000Z')+86400000).toISOString().slice(0,10)===s.startsOn&&BigInt(previous.generation)<=BigInt(value.accountGeneration));
 }else check(p.previous===null&&p.previousThroughOn===null&&p.previousClosingCents===null);
 const draft=value.draft===null?null:parseStatementMatchDraftReceipt(value.draft,businessId,statementId,true),allocations=draft?.allocations??[];
 const byRow=new Map<string,bigint>(),byMovement=new Map<string,bigint>();for(const row of allocations){byRow.set(row.statementRowId,(byRow.get(row.statementRowId)??0n)+BigInt(row.signedCents));byMovement.set(row.movementId,(byMovement.get(row.movementId)??0n)+BigInt(row.signedCents));}
 check(Array.isArray(value.rows)&&value.rows.length===s.rowCount);
 const rows=value.rows.map((row:unknown)=>{check(exact(row,['id','statementOn','signedCents','matchedCents','remainingCents'])&&customerUuid(row.id)&&customerDate(row.statementOn)&&row.statementOn>=startsOn&&row.statementOn<=endsOn&&moneyChannelCents(row.signedCents)&&row.signedCents!=='0'&&amount(row.matchedCents)&&amount(row.remainingCents));check(BigInt(row.matchedCents)===(byRow.get(row.id)??0n)&&BigInt(row.remainingCents)===BigInt(row.signedCents)-BigInt(row.matchedCents));return {id:row.id,statementOn:row.statementOn,signedCents:row.signedCents,matchedCents:row.matchedCents,remainingCents:row.remainingCents};});
 check(new Set(rows.map(row=>row.id)).size===rows.length&&BigInt(s.closingCents)-BigInt(s.openingCents)-rows.reduce((sum,row)=>sum+BigInt(row.signedCents),0n)===BigInt(s.statementDifferenceCents));
 const rowIndex=new Map(rows.map(row=>[row.id,row]));check(allocations.every(row=>rowIndex.has(row.statementRowId)));
 check(Array.isArray(value.sources)&&value.sources.length<=1040);
 const sources=value.sources.map((row:unknown)=>{
  check(exact(row,['kind','movementId','eventId','template','effectiveOn','cents','matchedCents','remainingCents','reference','label'])||exact(row,['kind','reference','sha256','effectiveOn','cents','matchedCents','remainingCents','label']));
  if(row.kind==='movement'){
   check(customerUuid(row.movementId)&&customerUuid(row.eventId)&&typeof row.template==='string'&&/^P[0-9]{2}$/.test(row.template)&&customerDate(row.effectiveOn)&&row.effectiveOn<=endsOn
    &&moneyChannelCents(row.cents)&&row.cents!=='0'&&amount(row.matchedCents)&&amount(row.remainingCents)&&(row.reference===null||label(row.reference))&&label(row.label));
   check(BigInt(row.matchedCents)===(byMovement.get(row.movementId)??0n)&&BigInt(row.remainingCents)===BigInt(row.cents)-BigInt(row.matchedCents));
   return {kind:'movement' as const,movementId:row.movementId,eventId:row.eventId,template:row.template,effectiveOn:row.effectiveOn,cents:row.cents,matchedCents:row.matchedCents,remainingCents:row.remainingCents,reference:row.reference,label:row.label};
  }
  const opening:unknown=row;check(exact(opening,['kind','reference','sha256','effectiveOn','cents','matchedCents','remainingCents','label'])&&opening.kind==='opening'&&label(opening.reference)&&sha(opening.sha256)&&customerDate(opening.effectiveOn)&&opening.effectiveOn<=startsOn&&moneyChannelCents(opening.cents)&&opening.cents!=='0'&&opening.matchedCents==='0'&&opening.remainingCents===opening.cents&&label(opening.label));
  return {kind:'opening' as const,reference:opening.reference,sha256:opening.sha256,effectiveOn:opening.effectiveOn,cents:opening.cents,matchedCents:'0',remainingCents:opening.remainingCents,label:opening.label};
 });
 check(new Set(sources.map(row=>row.kind==='movement'?'movement:'+row.movementId:JSON.stringify(['opening',row.reference,row.sha256]))).size===sources.length);
 const active=preparationState==='initial'||preparationState==='continuing';if(!active)check(sources.length===0);
 const movementIndex=new Map(sources.filter(row=>row.kind==='movement').map(row=>[row.movementId,row]));
 const expectedSupported=active&&allocations.every(item=>{const source=movementIndex.get(item.movementId),row=rowIndex.get(item.statementRowId);if(!source||!row)return false;const cents=BigInt(item.signedCents);return source.effectiveOn<=row.statementOn&&cents*BigInt(source.cents)>0n&&cents*BigInt(row.signedCents)>0n;})
  &&sources.filter(row=>row.kind==='movement').every(row=>{const used=BigInt(row.matchedCents),capacity=BigInt(row.cents);return capacity>0n?used>=0n&&used<=capacity:used<=0n&&used>=capacity;});
 check(expectedSupported===value.ordinaryMatchesSupported);
 const current=parseReconciliationCurrent(value.current,businessId,statementId);check(Array.isArray(value.history)&&value.history.length<=20&&(!value.historyHasMore||value.history.length===20));
 const history=value.history.map(row=>parseReconciliationReceipt(row,businessId,statementId));for(let i=0;i<history.length;i++){const row=history[i]!;check(row.accountId===s.accountId&&BigInt(row.generation)<=BigInt(value.accountGeneration)&&(i===0||BigInt(history[i-1]!.generation)>BigInt(row.generation)));}
 if(current.state==='absent')check(history.length===0);else check(history.length>0&&JSON.stringify(current.receipt)===JSON.stringify(history[0]));
 let savedReview:Pick<ReturnType<typeof parseReconciliationReview>,'openingAllocations'|'timingEvidence'>|null=null;
 if(value.savedReview!==null){check(history.length>0&&draft!==null&&exact(value.savedReview,['openingAllocations','timingEvidence']));const review=parseReconciliationReview({statementId,draftRevision:history[0]!.draftRevision,previousReconciliationId:null,...value.savedReview});savedReview={openingAllocations:review.openingAllocations,timingEvidence:review.timingEvidence};}else check(history.length===0);
 return {state:'loaded' as const,schemaVersion:1 as const,businessId,observedAt:value.observedAt,
  statement:{statementId,accountId:s.accountId,channelVersionId:s.channelVersionId,startsOn:s.startsOn,endsOn:s.endsOn,openingCents:s.openingCents,closingCents:s.closingCents,statementDifferenceCents:s.statementDifferenceCents,rowCount:s.rowCount,fileSha256:s.fileSha256,rowsSha256:s.rowsSha256,dateConvention:s.dateConvention,completenessEvidence:s.completenessEvidence},
  account:{accountId:s.accountId,code:a.code,name:a.name,channelLabel:a.channelLabel,maskedSuffix:a.maskedSuffix},accountGeneration:value.accountGeneration,draft,
  preparation:{state:preparationState,previous,previousThroughOn:p.previousThroughOn===null?null:String(p.previousThroughOn),previousClosingCents:p.previousClosingCents===null?null:String(p.previousClosingCents)},
  rows,sources,ordinaryMatchesSupported:value.ordinaryMatchesSupported,current,history,historyHasMore:value.historyHasMore,savedReview};
}
export type ReconciliationWorkspace=Extract<ReturnType<typeof parseReconciliationWorkspace>,{state:'loaded'}>;
