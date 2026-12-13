// Nonposting owner count preparation. The eventual retained-write command must
// independently resolve this inventory under the finance fence; this is no authority.
import {customerDate,customerInstant,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import type {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
type Inventory=ReturnType<typeof parsePeriodCloseBalanceControls>;
type Document=Readonly<{reference:string;sha256:string}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_COUNT_REVIEW_REQUIRED');}
function label(value:unknown):value is string{return financeAccountReviewReason(value)&&[...value].length<=200;}
function document(value:unknown):Document{require(exact(value,['reference','sha256'])&&label(value.reference)&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
function cents(value:unknown):bigint{require(typeof value==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(value));const amount=BigInt(value);require(amount<=9223372036854775807n);return amount;}
function localDate(instant:string,zone:string){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(instant)).map(part=>[part.type,part.value]));return [parts.year!.padStart(4,'0'),parts.month,parts.day].join('-');}
export function preparePeriodClosePhysicalCount(input:unknown,inventory:Inventory){
 require(exact(input,['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail'])&&input.schemaVersion===1&&input.businessId===inventory.businessId&&input.periodId===inventory.periodId&&input.periodGeneration===inventory.generation&&customerUuid(input.accountId)&&input.sourceSha256===inventory.sourceSha256&&input.asOfOn===inventory.asOfOn&&customerDate(input.asOfOn)&&customerInstant(input.observedAt)&&localDate(input.observedAt,inventory.timeZone)===input.asOfOn&&financeAccountReviewReason(input.reason));
 require(inventory.state==='open'&&inventory.periodElapsed&&inventory.asOfOn===inventory.throughOn);
 const row=inventory.rows.find(row=>row.accountId===input.accountId);require(row&&(row.controlKind==='cash'||row.controlKind==='checks'));
 const evidence=document(input.evidence),detail=input.detail;let counted=0n;
 const warnings:{code:string;itemId?:string}[]=[],seen=new Set<string>(),origins=new Set<string>();
 const locations:Readonly<{itemId:string;location:string;amountCents:string}>[]=[],checks:Readonly<{itemId:string;sourceNamespace:string;externalId:string;payer:string;receivedOn:string;datedOn:string;amountCents:string;evidence:Document}>[]=[];
 if(row.controlKind==='cash'){
  require(exact(detail,['kind','locations'])&&detail.kind==='cash_count'&&Array.isArray(detail.locations)&&detail.locations.length>=1&&detail.locations.length<=128);
  for(const item of detail.locations){
   require(exact(item,['itemId','location','amountCents'])&&customerUuid(item.itemId)&&!seen.has(item.itemId)&&label(item.location)&&!origins.has(item.location));
   const amount=cents(item.amountCents);counted+=amount;seen.add(item.itemId);origins.add(item.location);
   locations.push(Object.freeze({itemId:item.itemId,location:item.location,amountCents:amount.toString()}));
  }
 }else{
  require(exact(detail,['kind','checks'])&&detail.kind==='check_inventory'&&Array.isArray(detail.checks)&&detail.checks.length<=1000);
  for(const item of detail.checks){
   require(exact(item,['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence'])&&customerUuid(item.itemId)&&!seen.has(item.itemId)&&typeof item.sourceNamespace==='string'&&/^[a-z][a-z0-9_.-]{0,99}$/.test(item.sourceNamespace)&&label(item.externalId)&&label(item.payer)&&customerDate(item.receivedOn)&&item.receivedOn<=inventory.asOfOn&&customerDate(item.datedOn));
   const key=JSON.stringify([item.sourceNamespace,item.externalId]);require(!origins.has(key));origins.add(key);seen.add(item.itemId);
   const amount=cents(item.amountCents);require(amount>0n);counted+=amount;
   checks.push(Object.freeze({itemId:item.itemId,sourceNamespace:item.sourceNamespace,externalId:item.externalId,payer:item.payer,receivedOn:item.receivedOn,datedOn:item.datedOn,amountCents:amount.toString(),evidence:document(item.evidence)}));
   if(item.datedOn>inventory.asOfOn)warnings.push({code:'postdated_check_requires_review',itemId:item.itemId});
  }
 }
 if(row.sourceState!=='matched')warnings.push({code:'recorded_source_unresolved'});
 const difference=counted-BigInt(row.bookCents);if(difference!==0n)warnings.push({code:'count_difference'});
 locations.sort((a,b)=>a.itemId.localeCompare(b.itemId));checks.sort((a,b)=>a.itemId.localeCompare(b.itemId));
 return Object.freeze({profile:'crest.period-close-physical-count.v1' as const,schemaVersion:1 as const,businessId:inventory.businessId,periodId:inventory.periodId,periodGeneration:inventory.generation,accountId:row.accountId,sourceSha256:inventory.sourceSha256,asOfOn:inventory.asOfOn,observedAt:input.observedAt,reason:input.reason,evidence,
  detail:row.controlKind==='cash'?Object.freeze({kind:'cash_count' as const,locations:Object.freeze(locations)}):Object.freeze({kind:'check_inventory' as const,checks:Object.freeze(checks)}),
  bookCents:row.bookCents,countedCents:counted.toString(),differenceCents:difference.toString(),state:warnings.length?'needs_review' as const:'review_ready' as const,warnings:Object.freeze(warnings.map(warning=>Object.freeze(warning))),recordingAuthorized:false as const,lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
}

// The saved check identities are verified against receipts and opening
// components under the database fence. The browser knows the book total
// alone. The server may flag a mismatch but cannot override a local warning.
export function savedCountWarnings(
 prepared:ReturnType<typeof preparePeriodClosePhysicalCount>,
 state:'review_ready'|'needs_review',
){
 if(prepared.state===state)return prepared.warnings;
 require(prepared.detail.kind==='check_inventory'&&state==='needs_review'&&prepared.state==='review_ready');
 return Object.freeze([Object.freeze({code:'check_identity_mismatch'})]);
}
