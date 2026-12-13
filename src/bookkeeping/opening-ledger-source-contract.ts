import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {openingSourceAccountRules} from './opening-source-account-rules.ts';
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function parseOpeningLedgerSource(value:unknown,businessId:string,componentId:string,sourceSha256:string){
 if(exact(value,['state'])&&value.state==='absent')return {state:'absent' as const};
 check(exact(value,['state','schemaVersion','businessId','componentId','cutoverId','openedOn','kind','sourceId','sourceItemId',
  'sourceVersion','sourceSha256','accountId','debitCents','creditCents','reference','description','documents'])
  &&value.state==='ready'&&value.schemaVersion===1&&value.businessId===businessId&&value.componentId===componentId&&value.sourceSha256===sourceSha256
  &&customerUuid(value.cutoverId)&&customerDate(value.openedOn)&&typeof value.kind==='string'
  &&(Object.hasOwn(openingSourceAccountRules,value.kind)||value.kind==='opening_equity')&&customerUuid(value.sourceId)
  &&(value.sourceItemId===null||customerUuid(value.sourceItemId))&&amount(value.sourceVersion)&&value.sourceVersion!=='0'&&sha(value.sourceSha256)
  &&customerUuid(value.accountId)&&amount(value.debitCents)&&amount(value.creditCents)&&(value.debitCents==='0')!==(value.creditCents==='0')
  &&financeAccountReviewReason(value.reference)&&(value.description===null||financeAccountReviewReason(value.description))
  &&Array.isArray(value.documents)&&value.documents.length<=7);
 const seen=new Set<string>();
 const documents=value.documents.map((document:unknown)=>{
  check(exact(document,['reference','sha256'])&&financeAccountReviewReason(document.reference)&&sha(document.sha256));
  const key=document.reference+'\0'+document.sha256;check(!seen.has(key));seen.add(key);
  return {reference:document.reference,sha256:document.sha256};
 });
 return {state:'ready' as const,componentId,cutoverId:value.cutoverId,openedOn:value.openedOn,kind:value.kind,
  sourceId:value.sourceId,sourceItemId:value.sourceItemId,sourceVersion:value.sourceVersion,sourceSha256:value.sourceSha256,
  accountId:value.accountId,debitCents:value.debitCents,creditCents:value.creditCents,reference:value.reference,
  description:value.description,documents};
}
