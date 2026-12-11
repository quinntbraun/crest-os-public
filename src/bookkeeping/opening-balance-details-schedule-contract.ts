// Shared private-screen contract. Actual account authority remains in SQL.
import {customerUuid,customerVersion,customerInstant,customerDate,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseFinanceAccountPage} from './finance-account-contract.ts';
import {normalizeOpeningBalanceDetails,OpeningBalanceDetailsError} from './opening-balance-details-contract.ts';
import type {OpeningBalanceDetailsInput} from './opening-balance-details-contract.ts';
function check(value:unknown):asserts value{if(!value)throw new OpeningBalanceDetailsError();}
const receiptFields=['schemaVersion','businessId','scheduleRevisionId','worksheetRevisionId','revision','operationId','auditEventId','recordedBy','recordedAt','evidenceSha256'] as const;
function same(a:unknown,b:unknown):boolean{
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const left=Object.keys(a).sort(),right=Object.keys(b).sort();return left.length===right.length&&left.every((key,i)=>key===right[i]&&same((a as Record<string,unknown>)[key],(b as Record<string,unknown>)[key]));
}
function accounts(value:unknown,businessId:string){
 check(Array.isArray(value)&&value.length<=2048);const result=[];
 for(let i=0;i<value.length;i+=25)result.push(...parseFinanceAccountPage({schemaVersion:1,businessId,hasMore:false,rows:structuredClone(value.slice(i,i+25))},businessId).rows);
 check(new Set(result.map(a=>a.id)).size===result.length&&new Set(result.map(a=>a.code)).size===result.length);return Object.freeze(result);
}
export function parseOpeningBalanceDetailsReceipt(value:unknown,businessId:string){
 check(customerUuid(businessId)&&exact(value,receiptFields)&&value.schemaVersion===1&&value.businessId===businessId
  &&customerUuid(value.scheduleRevisionId)&&customerUuid(value.worksheetRevisionId)&&customerVersion(value.revision)
  &&customerUuid(value.operationId)&&customerUuid(value.auditEventId)&&customerUuid(value.recordedBy)&&customerInstant(value.recordedAt)
  &&typeof value.evidenceSha256==='string'&&/^[a-f0-9]{64}$/.test(value.evidenceSha256));
 return Object.freeze({schemaVersion:1 as const,businessId,scheduleRevisionId:value.scheduleRevisionId,worksheetRevisionId:value.worksheetRevisionId,
  revision:value.revision,operationId:value.operationId,auditEventId:value.auditEventId,recordedBy:value.recordedBy,recordedAt:value.recordedAt,evidenceSha256:value.evidenceSha256});
}
export type OpeningBalanceDetailsReceipt=ReturnType<typeof parseOpeningBalanceDetailsReceipt>;
export function parseOpeningBalanceDetailsContext(value:unknown,businessId:string){
 check(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','worksheetRevisionId','worksheetRevision','cutoverOn','cutoverAt','accounts'])&&value.schemaVersion===1&&value.businessId===businessId
  &&customerUuid(value.worksheetRevisionId)&&customerVersion(value.worksheetRevision)&&customerDate(value.cutoverOn)&&customerInstant(value.cutoverAt));
 return Object.freeze({schemaVersion:1 as const,businessId,worksheetRevisionId:value.worksheetRevisionId,worksheetRevision:value.worksheetRevision,cutoverOn:value.cutoverOn,cutoverAt:value.cutoverAt,accounts:accounts(value.accounts,businessId)});
}
export function openingBalanceDetailsMatchesWorksheet(context:ReturnType<typeof parseOpeningBalanceDetailsContext>,worksheet:{businessId:string;worksheetRevisionId:string;revision:string;cutoverOn:string;cutoverAt:string}){
 // Existing worksheets retain whole-second UTC receipts; detail snapshots retain
 // microseconds. Compare their exact instants without rounding through Date.
 const canonical=(value:string)=>value.replace(/(?:\.([0-9]{1,6}))?Z$/,(_match,fraction:string|undefined)=>'.'+(fraction??'').padEnd(6,'0')+'Z');
 return context.businessId===worksheet.businessId&&context.worksheetRevisionId===worksheet.worksheetRevisionId&&context.worksheetRevision===worksheet.revision
  &&context.cutoverOn===worksheet.cutoverOn&&canonical(context.cutoverAt)===canonical(worksheet.cutoverAt);
}
export function prepareOpeningBalanceDetailsSave(value:unknown,context:ReturnType<typeof parseOpeningBalanceDetailsContext>){
 check(exact(value,['worksheetRevision','expectedRevision','input'])&&value.worksheetRevision===context.worksheetRevision&&customerVersion(value.expectedRevision,true)&&BigInt(value.expectedRevision)<9223372036854775807n);
 const evidence=normalizeOpeningBalanceDetails(value.input,{cutoverOn:context.cutoverOn,cutoverAt:context.cutoverAt},context.accounts);
 return Object.freeze({worksheetRevision:context.worksheetRevision,expectedRevision:value.expectedRevision,input:structuredClone(value.input) as OpeningBalanceDetailsInput,evidence});
}
// Wire shape only. The database validates every detail, derived field, actual
// account and source reference under its authority fences, including on replay.
export function parseOpeningBalanceDetailsWireSave(value:unknown){
 check(exact(value,['worksheetRevision','expectedRevision','evidence'])&&customerVersion(value.worksheetRevision)&&customerVersion(value.expectedRevision,true)&&BigInt(value.expectedRevision)<9223372036854775807n);
 const e=value.evidence;
 check(exact(e,['schemaVersion','profile','cutoverOn','cutoverAt','currency','state','reason','items','reviews','totals','warnings','unresolvedKinds','posted','postingAuthorized','fullSourceClosureVerified','completeOpening'])&&e.schemaVersion===1&&e.profile==='crest.opening-balance-details-candidate.v1'&&e.currency==='USD'&&e.state==='evidence_prepared'
  &&customerDate(e.cutoverOn)&&customerInstant(e.cutoverAt)&&Array.isArray(e.items)&&e.items.length<=1000&&Array.isArray(e.reviews)&&e.reviews.length===13
  &&e.posted===false&&e.postingAuthorized===false&&e.fullSourceClosureVerified===false&&e.completeOpening===false
  &&new TextEncoder().encode(JSON.stringify({schemaVersion:1,reason:e.reason,items:e.items,reviews:e.reviews})).byteLength<=2097152);
 return Object.freeze({worksheetRevision:value.worksheetRevision,expectedRevision:value.expectedRevision,evidence:structuredClone(e)});
}
export function parseOpeningBalanceDetailsView(value:unknown,businessId:string){
 check(exact(value,[...receiptFields,'evidence','accounts']));const {evidence:raw,accounts:inventory,...saved}=value;
 const receipt=parseOpeningBalanceDetailsReceipt(saved,businessId);check(raw&&typeof raw==='object'&&!Array.isArray(raw));
 const body=raw as Record<string,unknown>;check(customerDate(body.cutoverOn)&&customerInstant(body.cutoverAt)&&Array.isArray(body.items));
 const actual=accounts(inventory,businessId),evidence=normalizeOpeningBalanceDetails({schemaVersion:1,reason:body.reason,items:body.items,reviews:body.reviews},{cutoverOn:body.cutoverOn,cutoverAt:body.cutoverAt},actual);
 check(same(evidence,body)&&actual.length===new Set(evidence.items.map(i=>i.accountId)).size);
 return Object.freeze({...receipt,evidence,accounts:actual});
}
export function parseOpeningBalanceDetailsStored(value:unknown,businessId:string){
 check(exact(value,['schemaVersion','businessId','worksheetRevisionId','schedule'])&&value.schemaVersion===1&&value.businessId===businessId&&customerUuid(value.worksheetRevisionId));
 const schedule=value.schedule===null?null:parseOpeningBalanceDetailsView(value.schedule,businessId);check(!schedule||schedule.worksheetRevisionId===value.worksheetRevisionId);
 return Object.freeze({worksheetRevisionId:value.worksheetRevisionId,schedule});
}
export function parseOpeningBalanceDetailsHistory(value:unknown,businessId:string,beforeRevision:string|null,pageSize:number){
 check((beforeRevision===null||customerVersion(beforeRevision))&&Number.isInteger(pageSize)&&pageSize>=1&&pageSize<=50
  &&exact(value,['schemaVersion','businessId','worksheetRevisionId','rows','hasMore'])&&value.schemaVersion===1&&value.businessId===businessId&&customerUuid(value.worksheetRevisionId)&&Array.isArray(value.rows)&&value.rows.length<=pageSize&&typeof value.hasMore==='boolean'&&(!value.hasMore||value.rows.length===pageSize));
 const rows=value.rows.map(r=>parseOpeningBalanceDetailsReceipt(r,businessId));let previous=beforeRevision;
 for(const r of rows){check(r.worksheetRevisionId===value.worksheetRevisionId&&(previous===null||BigInt(r.revision)<BigInt(previous)));previous=r.revision;}
 return Object.freeze({worksheetRevisionId:value.worksheetRevisionId,rows:Object.freeze(rows),hasMore:value.hasMore});
}
export function parseOpeningBalanceDetailsOperation(value:unknown,businessId:string,operationId:string){
 check(customerUuid(businessId)&&customerUuid(operationId));
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'||value.state==='retired'))return Object.freeze({state:value.state});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const});
 check(exact(value,['state','receipt'])&&value.state==='committed');const receipt=parseOpeningBalanceDetailsReceipt(value.receipt,businessId);check(receipt.operationId===operationId);
 return Object.freeze({state:'committed' as const,receipt});
}
