import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parsePeriodCloseReconciliationInventory} from './period-close-reconciliation-contract.ts';
type Binding=Parameters<typeof parsePeriodCloseReconciliationInventory>[1];
function require(v:unknown):asserts v{if(!v)throw Error('PERIOD_CLOSE_OUTSTANDING_REVIEW_REQUIRED');}
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const cents=(v:unknown):v is string=>typeof v==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(v);
export function parsePeriodCloseOutstandingInventory(v:unknown,binding:Binding){
 require(exact(v,['profile','reconciliations','statements','completeExceptionInventory','lockAuthorized','sourceSha256'])&&v.profile==='crest.period-close-outstanding-inventory.v1'&&v.completeExceptionInventory===false&&v.lockAuthorized===false&&hash(v.sourceSha256)&&Array.isArray(v.statements)&&v.statements.length<=1000);
 const reconciliations=parsePeriodCloseReconciliationInventory(v.reconciliations,binding);
 const expected=new Map(reconciliations.statements.filter(r=>r.endsOn===binding.throughOn&&r.verification.state==='current').map(r=>[r.statementId,r]));require(v.statements.length===expected.size);let previous='';
 const statements=v.statements.map(row=>{
  require(exact(row,['statementId','accountId','reconciliationId','planSha256','supported','supportedOutstandingCents','timingItems'])&&customerUuid(row.statementId)&&row.statementId>previous&&typeof row.supported==='boolean');previous=row.statementId;
  const source=expected.get(row.statementId);require(source&&'receipt'in source.verification&&source.verification.receipt&&row.accountId===source.accountId&&row.reconciliationId===source.verification.receipt.reconciliationId&&row.planSha256===source.verification.receipt.planSha256);expected.delete(row.statementId);
  require(row.supported?cents(row.supportedOutstandingCents)&&Array.isArray(row.timingItems)&&row.timingItems.length<=1040:row.supportedOutstandingCents===null&&row.timingItems===null);
  const keys=new Set<string>();const timingItems=row.supported?(row.timingItems as unknown[]).map(item=>{
   require(exact(item,['kind','movementId','reference','sha256','eventId','effectiveOn','signedCents','expectedClearOn','reason'])&&customerDate(item.effectiveOn)&&item.effectiveOn<=binding.throughOn&&cents(item.signedCents)&&item.signedCents!=='0'&&customerDate(item.expectedClearOn)&&item.expectedClearOn>binding.throughOn&&financeAccountReviewReason(item.reason));
   require(item.kind==='movement'?customerUuid(item.movementId)&&customerUuid(item.eventId)&&item.reference===null&&item.sha256===null:item.kind==='opening'&&item.movementId===null&&item.eventId===null&&financeAccountReviewReason(item.reference)&&[...item.reference].length<=200&&hash(item.sha256));
   const key=JSON.stringify([item.kind,item.movementId,item.reference,item.sha256]);require(!keys.has(key));keys.add(key);
   return Object.freeze({kind:item.kind as 'movement'|'opening',movementId:item.movementId as string|null,eventId:item.eventId as string|null,reference:item.reference as string|null,sha256:item.sha256 as string|null,effectiveOn:item.effectiveOn,signedCents:item.signedCents,expectedClearOn:item.expectedClearOn,reason:item.reason});
  }):[];
  require(!row.supported||timingItems.reduce((sum,r)=>sum+BigInt(r.signedCents),0n)===BigInt(row.supportedOutstandingCents as string));
  return Object.freeze({statementId:source.statementId,accountId:source.accountId,reconciliationId:source.latestReconciliationId!,planSha256:row.planSha256 as string,supported:row.supported,supportedOutstandingCents:row.supportedOutstandingCents as string|null,timingItems:Object.freeze(timingItems)});
 });
 require(expected.size===0);
 const accounts=reconciliations.accounts.map(account=>{const statement=statements.find(s=>s.statementId===account.closingStatementId),reviewed=account.state==='covered'&&statement?.supported===true;return Object.freeze({accountId:account.accountId,code:account.code,name:account.name,state:reviewed?'reviewed' as const:'needs_review' as const,statement:statement??null});});
 return Object.freeze({profile:'crest.period-close-outstanding-inventory.v1' as const,...binding,reconciliationSourceSha256:reconciliations.sourceSha256,sourceSha256:v.sourceSha256,accounts:Object.freeze(accounts),reviewComplete:accounts.every(a=>a.state==='reviewed'),completeExceptionInventory:false as const,lockAuthorized:false as const});
}
