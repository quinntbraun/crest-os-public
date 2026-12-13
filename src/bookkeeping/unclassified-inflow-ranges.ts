import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {allocateCreditRanges} from './credit-ranges.ts';

// ACCOUNTING4.3/24.4: supplied-source cent lineage, not posting authority.
export const unclassifiedInflowCauses=['customer_payment','owner_contribution','borrowing','transfer_arrival','supplier_refund_claim','supplier_refund_cost','other_income','mistaken_return'] as const;
type Cause=typeof unclassifiedInflowCauses[number];
type Range={from:bigint;to:bigint;availableOn:string};
type Slice=Readonly<{offsetCents:string;cents:string}>;
type Binding=Readonly<{businessId:string;itemId:string;fundingOriginId:string;originalCents:string;actualOn:string;groupSequence:string;asOfOn:string}>;
type Claim={id:string;cause:Cause;effectiveOn:string;sourceSha256:string;remaining:Range[]};
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_RANGE_HISTORY_REQUIRED');}
function slices(value:unknown,limit:bigint,on:string){
 require(Array.isArray(value)&&value.length>0&&value.length<=10000);let end=0n;
 return value.map(item=>{
  require(exact(item,['offsetCents','cents'])&&isFinanceCents(item.offsetCents)&&positive(item.cents));
  const from=BigInt(item.offsetCents),to=from+BigInt(item.cents);require(from>=end&&to<=limit);end=to;
  return {from,to,availableOn:on};
 });
}
const amount=(ranges:readonly Range[])=>ranges.reduce((sum,range)=>sum+range.to-range.from,0n);
const project=(ranges:readonly Range[])=>Object.freeze(ranges.map(range=>Object.freeze({offsetCents:range.from.toString(),cents:(range.to-range.from).toString()})));

// Adapted from the existing owner-funding half-open range ledger. Dates stay
// attached to free segments so a later correction cannot authorize earlier use.
function take(available:Range[],requested:Range){
 let cursor=requested.from;const next:Range[]=[];
 for(const prior of available){
  if(prior.to<=requested.from||prior.from>=requested.to){next.push(prior);continue;}
  const from=prior.from>requested.from?prior.from:requested.from,to=prior.to<requested.to?prior.to:requested.to;
  require(from===cursor&&prior.availableOn<=requested.availableOn);cursor=to;
  if(prior.from<from)next.push({...prior,to:from});if(to<prior.to)next.push({...prior,from:to});
 }
 require(cursor===requested.to);return next;
}
function restore(available:Range[],range:Range){
 require(!available.some(prior=>prior.from<range.to&&range.from<prior.to));
 const ordered=[...available,{...range}].sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0),merged:Range[]=[];
 for(const prior of ordered){const last=merged.at(-1);if(last&&last.to===prior.from&&last.availableOn===prior.availableOn)last.to=prior.to;else merged.push({...prior});}
 return merged;
}

function calculate(binding:Binding,input:unknown){
 require(exact(binding,['businessId','itemId','fundingOriginId','originalCents','actualOn','groupSequence','asOfOn'])&&customerUuid(binding.businessId)&&customerUuid(binding.itemId)&&customerUuid(binding.fundingOriginId)&&positive(binding.originalCents)&&customerDate(binding.actualOn)&&customerDate(binding.asOfOn)&&binding.actualOn<=binding.asOfOn&&customerVersion(binding.groupSequence)&&Array.isArray(input)&&input.length<=10000);
 require(new TextEncoder().encode(JSON.stringify(input)).byteLength<=16777216);
 const original=BigInt(binding.originalCents),claims=new Map<string,Claim>(),ids=new Set<string>(),operations=new Map<string,string>(),events=new Map<string,string>(),positions=new Map<string,string>(),groups=new Map<string,{operationId:string;dates:Set<string>;reversal:boolean}>();
 let free:Range[]=[{from:0n,to:original,availableOn:binding.actualOn}];
 let lastGroup=BigInt(binding.groupSequence),lastEvent=0,lastComponent=0;
 for(const row of input){
  require(exact(row,['id','businessId','itemId','fundingOriginId','operationId','eventId','groupSequence','eventSequence','componentSequence','action','cause','cents','effectiveOn','ranges','reversesId','originalSourceSha256','sourceSha256'])&&customerUuid(row.id)&&!ids.has(row.id)&&row.businessId===binding.businessId&&row.itemId===binding.itemId&&row.fundingOriginId===binding.fundingOriginId&&customerUuid(row.operationId)&&customerUuid(row.eventId)&&customerVersion(row.groupSequence)&&Number.isInteger(row.eventSequence)&&Number(row.eventSequence)>=1&&Number(row.eventSequence)<=2147483647&&Number.isInteger(row.componentSequence)&&Number(row.componentSequence)>=1&&Number(row.componentSequence)<=2147483647&&(row.action==='classify'||row.action==='reverse')&&unclassifiedInflowCauses.some(cause=>cause===row.cause)&&positive(row.cents)&&customerDate(row.effectiveOn)&&binding.actualOn<=row.effectiveOn&&row.effectiveOn<=binding.asOfOn&&digest(row.sourceSha256));
  const group=BigInt(row.groupSequence),event=Number(row.eventSequence),component=Number(row.componentSequence);
  require(group>BigInt(binding.groupSequence)&&(group>lastGroup||group===lastGroup&&(event>lastEvent||event===lastEvent&&component>lastComponent)));
  lastGroup=group;lastEvent=event;lastComponent=component;
  const priorGroup=groups.get(row.groupSequence);if(priorGroup){require(priorGroup.operationId===row.operationId);priorGroup.dates.add(row.effectiveOn);priorGroup.reversal||=row.action==='reverse';require(!priorGroup.reversal||priorGroup.dates.size===1);}else groups.set(row.groupSequence,{operationId:row.operationId,dates:new Set([row.effectiveOn]),reversal:row.action==='reverse'});
  require(!operations.has(row.operationId)||operations.get(row.operationId)===row.groupSequence);operations.set(row.operationId,row.groupSequence);
  const position=row.groupSequence+':'+event,material=position+':'+row.operationId+':'+row.effectiveOn;
  require(!events.has(row.eventId)||events.get(row.eventId)===material);events.set(row.eventId,material);require(!positions.has(position)||positions.get(position)===row.eventId);positions.set(position,row.eventId);
  const selected=slices(row.ranges,original,row.effectiveOn);require(amount(selected)===BigInt(row.cents));
  if(row.action==='classify'){
   require(row.reversesId===null&&row.originalSourceSha256===null);
   for(const range of selected)free=take(free,range);
   claims.set(row.id,{id:row.id,cause:row.cause as Cause,effectiveOn:row.effectiveOn,sourceSha256:row.sourceSha256,remaining:selected.map(range=>({...range}))});
  }else{
   require(customerUuid(row.reversesId)&&digest(row.originalSourceSha256));const parent=claims.get(row.reversesId);
   require(parent&&parent.cause===row.cause&&parent.sourceSha256===row.originalSourceSha256&&parent.effectiveOn<=row.effectiveOn);
   for(const range of selected){parent.remaining=take(parent.remaining,range);free=restore(free,range);}
  }
  ids.add(row.id);
 }
 let returned=0n,customer=0n,noncustomer=0n;
 for(const claim of claims.values()){const cents=amount(claim.remaining);if(claim.cause==='mistaken_return')returned+=cents;else if(claim.cause==='customer_payment')customer+=cents;else noncustomer+=cents;}
 const unidentified=amount(free);require(unidentified+returned+customer+noncustomer===original);
 const result=Object.freeze({businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,originalCents:binding.originalCents,unidentifiedCents:unidentified.toString(),directNetReturnedCents:returned.toString(),customerAttributedCents:customer.toString(),terminalNoncustomerCents:noncustomer.toString(),availableRanges:project(free),entries:input.length,claims:Object.freeze([...claims.values()].map(claim=>Object.freeze({id:claim.id,cause:claim.cause,remainingRanges:project(claim.remaining)}))),fullFinancialInterpretation:false as const,postingAuthorized:false as const,completeBackup:false as const});
 return {result,free};
}

export function replayUnclassifiedInflowRanges(binding:Binding,input:unknown){return calculate(binding,input).result;}

export function planUnclassifiedInflowReturnRanges(binding:Binding,input:unknown,cents:string,effectiveOn:string){
 require(positive(cents));const {result:replay,free}=calculate(binding,input);
 require(customerDate(effectiveOn)&&binding.actualOn<=effectiveOn&&effectiveOn<=binding.asOfOn);
 const original=BigInt(binding.originalCents),eligible=free.filter(range=>range.availableOn<=effectiveOn);
 // Reuse the exact cent allocator as a zero-tax range basis; no charge or journal
 // is created, and its calculated financial components are never exposed.
 const selected=allocateCreditRanges({inclusiveCents:original,netCents:original,taxCents:0n,discountCents:0n},eligible.map(range=>({first:range.from+1n,last:range.to})),BigInt(cents));
 const ranges:readonly Slice[]=Object.freeze(selected.ranges.map(range=>Object.freeze({offsetCents:(range.first-1n).toString(),cents:(range.last-range.first+1n).toString()})));
 return Object.freeze({businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,effectiveOn,cents,ranges,unidentifiedBefore:replay.unidentifiedCents,unidentifiedAfter:(BigInt(replay.unidentifiedCents)-BigInt(cents)).toString(),postingAuthorized:false as const});
}
