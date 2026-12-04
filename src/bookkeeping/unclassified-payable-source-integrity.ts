import {createHash} from 'node:crypto';
import {customerDate,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseUnclassifiedPayableRequest} from './unclassified-payable-contract.ts';
import {createDatedConsumptionCapacity} from './unclassified-outflow-resolution-capacity.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_PAYABLE_SOURCE_INTEGRITY_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(value:string|null|undefined)=>{require(typeof value==='string');return parseRecoveryJson(value);};
function cents(value:unknown){require(typeof value==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(value)&&BigInt(value)<=9223372036854775807n);return BigInt(value);}
const sha=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');

// One AP capacity includes ordinary cash settlements and noncash P34 clearing
// resolutions. Every committed effective-date prefix must remain within it.
export function verifyUnclassifiedPayableSourceIntegrity(capture:CurrentBusinessRows){
 require(capture.profile==='crest.unclassified-business-candidate.v1'&&customerUuid(capture.businessId));
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 function index(name:string){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,'id');require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(map:Map<string,Row>,id:unknown){require(typeof id==='string');const row=map.get(id);require(row);return row;}
 const events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),resolutions=index('crest.unclassified_outflow_resolutions'),cutovers=index('crest.opening_cutovers'),payables=index('crest.supplier_payables'),accounts=index('crest.accounts'),expectedAccounts=new Map<string,bigint>();
 const seenSettlements=new Set<string>(),seenClassifications=new Set<string>();let totalRemaining=0n;
 for(const payable of payables.values()){
  const original=cents(payable.gross_cents);require(original>0n);let origin:Row,incurredOn:unknown;
  const review=json(payable.review);
  if(payable.opening_cutover_id===null){
   require(customerUuid(payable.bill_id)&&payable.opening_bill_id===null);const found=[...events.values()].filter(event=>event.supplier_payable_id===payable.id&&event.template==='P14');require(found.length===1);origin=found[0]!;require(review&&typeof review==='object'&&!Array.isArray(review)&&'incurredOn' in review);incurredOn=review.incurredOn;
  }else{
   require(payable.bill_id===null&&customerUuid(payable.opening_bill_id));const cutover=get(cutovers,payable.opening_cutover_id);origin=get(events,cutover.event_id);require(origin.template==='P27'&&origin.opening_cutover_id===cutover.id);
   const components=rows('crest.opening_posted_components').filter(component=>component.cutover_id===cutover.id&&component.supplier_payable_id===payable.id&&component.source_kind==='supplier_payable'&&component.source_item_id===payable.opening_bill_id);require(components.length===1);
   const basis=json(components[0]!.basis);require(basis&&typeof basis==='object'&&!Array.isArray(basis)&&'source' in basis&&basis.source&&typeof basis.source==='object'&&!Array.isArray(basis.source)&&'billId' in basis.source&&basis.source.billId===payable.opening_bill_id&&'incurredOn' in basis.source);incurredOn=basis.source.incurredOn;
  }
  require(customerDate(origin.effective_on)&&customerDate(incurredOn));const originGroup=get(groups,origin.group_id),rootSequence=BigInt(text(originGroup,'commit_sequence'));
  type Delta={sourceId:string;eventId:string;effectiveOn:string;groupSequence:string;signedPaidCents:string;ordinary:Row|null;classified:Row|null};
  const entries:Delta[]=[];
  for(const settlement of rows('crest.supplier_payable_settlements').filter(row=>row.payable_id===payable.id)){
   const found=[...events.values()].filter(event=>event.supplier_payable_settlement_id===settlement.id);require(found.length===1);const event=found[0]!,group=get(groups,event.group_id);require(event.template==='P15'&&cents(settlement.paid_cents)>0n);
   entries.push({sourceId:text(settlement,'id'),eventId:text(event,'id'),effectiveOn:text(event,'effective_on'),groupSequence:text(group,'commit_sequence'),signedPaidCents:text(settlement,'paid_cents'),ordinary:settlement,classified:null});
  }
  for(const detail of rows('crest.unclassified_payable_resolutions').filter(row=>row.payable_id===payable.id)){
   const resolution=get(resolutions,detail.id),event=get(events,resolution.event_id),group=get(groups,event.group_id);require(resolution.cause==='payable_settlement'&&detail.event_id===event.id&&['classify','reverse'].includes(text(resolution,'action'))&&cents(resolution.cents)>0n);
   entries.push({sourceId:text(resolution,'id'),eventId:text(event,'id'),effectiveOn:text(event,'effective_on'),groupSequence:text(group,'commit_sequence'),signedPaidCents:resolution.action==='classify'?text(resolution,'cents'):'-'+text(resolution,'cents'),ordinary:null,classified:detail});
  }
  require(entries.length<=10000);entries.sort((a,b)=>BigInt(a.groupSequence)<BigInt(b.groupSequence)?-1:BigInt(a.groupSequence)>BigInt(b.groupSequence)?1:a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0);
  const capacity=createDatedConsumptionCapacity([origin.effective_on,...entries.map(entry=>entry.effectiveOn)],original),sourceIds=new Set<string>(),eventIds=new Set<string>();let remaining=original,previousGroup:string|null=null;
  for(const [position,entry]of entries.entries()){
   require(customerUuid(entry.sourceId)&&customerUuid(entry.eventId)&&!sourceIds.has(entry.sourceId)&&!eventIds.has(entry.eventId)&&customerDate(entry.effectiveOn)&&entry.effectiveOn>=origin.effective_on&&customerVersion(entry.groupSequence)&&BigInt(entry.groupSequence)>rootSequence);
   if(previousGroup!==null&&previousGroup!==entry.groupSequence)require(capacity.valid());previousGroup=entry.groupSequence;
   if(entry.ordinary){require(entry.ordinary.remaining_before_cents===remaining.toString()&&!seenSettlements.has(entry.sourceId));seenSettlements.add(entry.sourceId);}
   else{
    const detail=entry.classified!,body=parseUnclassifiedPayableRequest(json(detail.request),capture.businessId);require(!seenClassifications.has(entry.sourceId)&&body.expectedPayableCents===remaining.toString());
    const prefix=entries.slice(0,position).filter(prior=>BigInt(prior.groupSequence)<BigInt(entry.groupSequence)).map(({sourceId,eventId,effectiveOn,groupSequence,signedPaidCents})=>({sourceId,eventId,effectiveOn,groupSequence,signedPaidCents}));
    const context={profile:'crest.supplier-payable-capacity.v1',businessId:capture.businessId,payableId:payable.id,originalCents:payable.gross_cents,remainingCents:remaining.toString(),payableMappingId:payable.payable_mapping_id,payableAccountId:payable.payable_account_id,originEventId:origin.id,originEffectiveOn:origin.effective_on,originIncurredOn:incurredOn,sourceOperationId:payable.operation_id,sourceReview:review,entries:prefix,postingAuthorized:false};
    require(body.payableHistorySha256===sha(context));seenClassifications.add(entry.sourceId);
   }
   remaining-=BigInt(entry.signedPaidCents);require(remaining>=0n&&remaining<=original);capacity.add(entry.effectiveOn,-BigInt(entry.signedPaidCents));sourceIds.add(entry.sourceId);eventIds.add(entry.eventId);
  }
  require(capacity.valid());expectedAccounts.set(text(payable,'payable_account_id'),(expectedAccounts.get(text(payable,'payable_account_id'))??0n)+remaining);totalRemaining+=remaining;
 }
 require(seenSettlements.size===rows('crest.supplier_payable_settlements').length&&seenClassifications.size===rows('crest.unclassified_payable_resolutions').length);
 for(const [accountId,expected]of expectedAccounts){const account=get(accounts,accountId);require(account.code==='2200'&&account.account_type==='liability'&&account.normal_side==='credit'&&account.control_kind==='payable'&&account.currency==='USD');const actual=rows('crest.journal_lines').filter(line=>line.account_id===accountId).reduce((sum,line)=>sum+cents(line.credit_cents)-cents(line.debit_cents),0n);require(actual===expected);}
 return Object.freeze({payables:payables.size,ordinarySettlements:seenSettlements.size,clearingSettlements:seenClassifications.size,remainingCents:totalRemaining.toString(),datedCapacityVerified:true as const,controlAccountsMatched:true as const,sourceAuthorityVerified:false as const,completeBackup:false as const});
}
