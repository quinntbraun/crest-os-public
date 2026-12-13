import {parsePeriodCloseCountReceipt} from './period-close-count-command-contract.ts';
import {customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {preparePeriodClosePhysicalCount,savedCountWarnings} from './period-close-physical-count-contract.ts';
import type {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
type Inventory=ReturnType<typeof parsePeriodCloseBalanceControls>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_SAVED_COUNT_REVIEW_REQUIRED');}
const receiptFields=['schemaVersion','businessId','countId','operationId','recoveryEpoch','periodId','accountId','revision','periodGeneration','sourceSha256','asOfOn','bookCents','countedCents','differenceCents','reviewState','auditEventId','lockPerformed','completeBooks'] as const;
function savedView(value:unknown,inventory:Inventory){
 require(exact(value,['receipt','observedAt','recordedAt','recordedBy','reason','evidence','sourceState','detail','sourceCurrent'])&&customerInstant(value.observedAt)&&customerInstant(value.recordedAt)&&value.recordedAt>=value.observedAt&&customerUuid(value.recordedBy)&&typeof value.sourceCurrent==='boolean'&&['matched','mismatch','unavailable','economic_violation'].includes(value.sourceState as string));
 require(exact(value.receipt,receiptFields)&&customerUuid(value.receipt.accountId));
 const r=parsePeriodCloseCountReceipt(value.receipt,inventory.businessId,{periodId:inventory.periodId,accountId:value.receipt.accountId});require(r.asOfOn===inventory.throughOn);
 const account=inventory.rows.find(row=>row.accountId===r.accountId);require(account&&(account.controlKind==='cash'||account.controlKind==='checks'));
 const current=r.sourceSha256===inventory.sourceSha256&&r.periodGeneration===inventory.generation&&r.asOfOn===inventory.asOfOn&&r.bookCents===account.bookCents&&value.sourceState===account.sourceState;
 require(value.sourceCurrent===current);
 // Validate retained content against its recorded snapshot. This validates the
 // count, not the historical ledger's completeness or its current applicability.
 const prepared=preparePeriodClosePhysicalCount({schemaVersion:1,businessId:r.businessId,periodId:r.periodId,periodGeneration:r.periodGeneration,accountId:r.accountId,sourceSha256:r.sourceSha256,asOfOn:r.asOfOn,observedAt:value.observedAt,reason:value.reason,evidence:value.evidence,detail:value.detail},
  {...inventory,state:'open',generation:r.periodGeneration,sourceSha256:r.sourceSha256,asOfOn:r.asOfOn,periodElapsed:true,rows:[{...account,bookCents:r.bookCents,sourceState:value.sourceState as typeof account.sourceState}]});
 require(prepared.countedCents===r.countedCents&&prepared.differenceCents===r.differenceCents);
 return Object.freeze({receipt:r,observedAt:value.observedAt,recordedAt:value.recordedAt,recordedBy:value.recordedBy,reason:prepared.reason,evidence:prepared.evidence,sourceState:value.sourceState as typeof account.sourceState,detail:prepared.detail,sourceCurrent:current,warnings:savedCountWarnings(prepared,r.reviewState)});
}
export function parsePeriodClosePhysicalCounts(input:unknown,inventory:Inventory){
 require(exact(input,['profile','businessId','periodId','periodGeneration','sourceSha256','rows','latestInventoryComplete','lockPerformed','completeBooks'])&&input.profile==='crest.period-close-physical-counts.v1'&&input.businessId===inventory.businessId&&input.periodId===inventory.periodId&&input.periodGeneration===inventory.generation&&input.sourceSha256===inventory.sourceSha256&&input.latestInventoryComplete===true&&input.lockPerformed===false&&input.completeBooks===false&&Array.isArray(input.rows)&&input.rows.length<=512);
 const accounts=new Set<string>(),ids=new Set<string>(),rows=input.rows.map(value=>{const row=savedView(value,inventory);require(!accounts.has(row.receipt.accountId)&&!ids.has(row.receipt.countId));accounts.add(row.receipt.accountId);ids.add(row.receipt.countId);return row;});
 const required=inventory.rows.filter(row=>['cash','checks'].includes(row.controlKind??'')&&row.evidenceRequired);
 const verified=rows.filter(row=>row.sourceCurrent&&row.receipt.reviewState==='review_ready').map(row=>row.receipt.accountId);
 return Object.freeze({profile:'crest.period-close-physical-counts.v1' as const,businessId:inventory.businessId,periodId:inventory.periodId,periodGeneration:inventory.generation,sourceSha256:inventory.sourceSha256,rows:Object.freeze(rows),
  verifiedAccountIds:Object.freeze(verified),missingAccountIds:Object.freeze(required.filter(row=>!accounts.has(row.accountId)).map(row=>row.accountId)),
  staleAccountIds:Object.freeze(rows.filter(row=>!row.sourceCurrent).map(row=>row.receipt.accountId)),unresolvedAccountIds:Object.freeze(rows.filter(row=>row.receipt.reviewState!=='review_ready').map(row=>row.receipt.accountId)),
  physicalEvidenceReviewed:required.every(row=>verified.includes(row.accountId)),latestInventoryComplete:true as const,lockPerformed:false as const,completeBooks:false as const});
}
export function parsePeriodClosePhysicalCountHistory(input:unknown,inventory:Inventory,request:Readonly<{accountId:string;beforeRevision:string|null;pageSize:number;latestRevision?:string}>){
 require(customerUuid(request.accountId)&&(request.beforeRevision===null||customerVersion(request.beforeRevision))&&Number.isInteger(request.pageSize)&&request.pageSize>=1&&request.pageSize<=50);
 require(exact(input,['profile','businessId','periodId','periodGeneration','accountId','sourceSha256','latestRevision','beforeRevision','pageSize','rows','hasMore','lockPerformed','completeBooks'])&&input.profile==='crest.period-close-physical-count-history.v1'&&input.businessId===inventory.businessId&&input.periodId===inventory.periodId&&input.periodGeneration===inventory.generation&&input.accountId===request.accountId&&input.sourceSha256===inventory.sourceSha256&&customerVersion(input.latestRevision,true)&&(request.latestRevision===undefined||input.latestRevision===request.latestRevision)&&input.beforeRevision===request.beforeRevision&&input.pageSize===request.pageSize&&Array.isArray(input.rows)&&input.rows.length<=request.pageSize&&typeof input.hasMore==='boolean'&&input.lockPerformed===false&&input.completeBooks===false);
 const latestRevision=input.latestRevision;const ids=new Set<string>();let previous=request.beforeRevision===null?BigInt(latestRevision)+1n:(BigInt(request.beforeRevision)<BigInt(latestRevision)+1n?BigInt(request.beforeRevision):BigInt(latestRevision)+1n);
 const rows=input.rows.map(value=>{const row=savedView(value,inventory);require(row.receipt.accountId===request.accountId&&!ids.has(row.receipt.countId)&&BigInt(row.receipt.revision)===previous-1n&&BigInt(row.receipt.revision)<=BigInt(latestRevision));previous=BigInt(row.receipt.revision);ids.add(row.receipt.countId);return row;});
 require(input.hasMore===(rows.length>0&&previous>1n)&&(!input.hasMore||rows.length===request.pageSize));
 return Object.freeze({profile:'crest.period-close-physical-count-history.v1' as const,businessId:inventory.businessId,periodId:inventory.periodId,periodGeneration:inventory.generation,accountId:request.accountId,sourceSha256:inventory.sourceSha256,latestRevision:input.latestRevision,rows:Object.freeze(rows),hasMore:input.hasMore,nextBeforeRevision:input.hasMore?rows.at(-1)!.receipt.revision:null,lockPerformed:false as const,completeBooks:false as const});
}
// Closed normalized HTTP views retain derived fields. Rebuild only the known
// database envelope, then independently validate all detail and derived results.
function rawSavedViews(rows:unknown){
 require(Array.isArray(rows));return rows.map(row=>{require(exact(row,['receipt','observedAt','recordedAt','recordedBy','reason','evidence','sourceState','detail','sourceCurrent','warnings'])&&Array.isArray(row.warnings));const {warnings,...raw}=row;return {raw,warnings};});
}
function sameWarnings(actual:unknown,expected:readonly Readonly<{code:string;itemId?:string}>[]){
 require(Array.isArray(actual)&&actual.length===expected.length);actual.forEach((row,i)=>{const e=expected[i]!;require(exact(row,e.itemId?['code','itemId']:['code'])&&row.code===e.code&&row.itemId===e.itemId);});
}
export function parsePeriodClosePhysicalCountsView(input:unknown,inventory:Inventory){
 require(exact(input,['profile','businessId','periodId','periodGeneration','sourceSha256','rows','verifiedAccountIds','missingAccountIds','staleAccountIds','unresolvedAccountIds','physicalEvidenceReviewed','latestInventoryComplete','lockPerformed','completeBooks']));
 const {verifiedAccountIds,missingAccountIds,staleAccountIds,unresolvedAccountIds,physicalEvidenceReviewed,rows,...body}=input;
 const projected=rawSavedViews(rows),parsed=parsePeriodClosePhysicalCounts({...body,rows:projected.map(row=>row.raw)},inventory);
 const lists={verifiedAccountIds,missingAccountIds,staleAccountIds,unresolvedAccountIds};
 for(const key of ['verifiedAccountIds','missingAccountIds','staleAccountIds','unresolvedAccountIds'] as const){const list=lists[key];require(Array.isArray(list)&&list.length===parsed[key].length&&list.every((value,i)=>value===parsed[key][i]));}
 require(physicalEvidenceReviewed===parsed.physicalEvidenceReviewed);projected.forEach((row,i)=>sameWarnings(row.warnings,parsed.rows[i]!.warnings));return parsed;
}
export function parsePeriodClosePhysicalCountHistoryView(input:unknown,inventory:Inventory,request:Parameters<typeof parsePeriodClosePhysicalCountHistory>[2]){
 require(exact(input,['profile','businessId','periodId','periodGeneration','accountId','sourceSha256','latestRevision','rows','hasMore','nextBeforeRevision','lockPerformed','completeBooks']));
 const {rows,nextBeforeRevision,...body}=input,projected=rawSavedViews(rows);
 const parsed=parsePeriodClosePhysicalCountHistory({...body,rows:projected.map(row=>row.raw),beforeRevision:request.beforeRevision,pageSize:request.pageSize},inventory,request);
 require(nextBeforeRevision===parsed.nextBeforeRevision);projected.forEach((row,i)=>sameWarnings(row.warnings,parsed.rows[i]!.warnings));return parsed;
}
