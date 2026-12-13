import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {allocateCreditRanges} from './credit-ranges.ts';
import {planUnclassifiedInflowReturnRanges,replayUnclassifiedInflowRanges} from './unclassified-inflow-ranges.ts';

type Binding=Parameters<typeof replayUnclassifiedInflowRanges>[0];
type Slice=Readonly<{offsetCents:string;cents:string}>;
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_CUSTOMER_LINEAGE_REQUIRED');}
const freeze=(ranges:Slice[])=>Object.freeze(ranges.map(range=>Object.freeze(range)));
function slices(value:unknown,total:string){
 require(positive(total)&&Array.isArray(value)&&value.length>0&&value.length<=10000&&new TextEncoder().encode(JSON.stringify(value)).byteLength<=1048576);
 let end=0n;return value.map(part=>{
  require(exact(part,['offsetCents','cents'])&&isFinanceCents(part.offsetCents)&&positive(part.cents));
  const from=BigInt(part.offsetCents),through=from+BigInt(part.cents);require(from>=end&&through<=BigInt(total));end=through;
  return {offsetCents:part.offsetCents,cents:part.cents};
 });
}
function localSlices(value:unknown,total:string){
 require(Array.isArray(value)&&value.length>0&&value.length<=10000&&new TextEncoder().encode(JSON.stringify(value)).byteLength<=1048576);
 const converted=value.map(part=>{
  require(exact(part,['firstCent','lastCent'])&&positive(part.firstCent)&&positive(part.lastCent)&&BigInt(part.firstCent)<=BigInt(part.lastCent));
  return {offsetCents:(BigInt(part.firstCent)-1n).toString(),cents:(BigInt(part.lastCent)-BigInt(part.firstCent)+1n).toString()};
 });return slices(converted,total);
}
const sum=(ranges:readonly Slice[])=>ranges.reduce((amount,range)=>amount+BigInt(range.cents),0n);

// A customer's contiguous lot coordinate is a view over the same original root
// portions. Converting coordinates never creates another receipt or funding root.
export function mapUnclassifiedCustomerOriginRanges(rootCents:string,attributed:unknown,local:unknown){
 const origin=slices(attributed,rootCents),selected=localSlices(local,sum(origin).toString()),result:Slice[]=[];
 let index=0,localStart=0n;
 for(const request of selected){
  let cursor=BigInt(request.offsetCents);const through=cursor+BigInt(request.cents);
  while(cursor<through){
   while(index<origin.length&&localStart+BigInt(origin[index]!.cents)<=cursor){localStart+=BigInt(origin[index]!.cents);index++;}
   const part=origin[index];require(part);
   const end=localStart+BigInt(part.cents)<through?localStart+BigInt(part.cents):through;
   const offset=BigInt(part.offsetCents)+cursor-localStart,cents=end-cursor,last=result.at(-1);
   if(last&&BigInt(last.offsetCents)+BigInt(last.cents)===offset)result[result.length-1]={offsetCents:last.offsetCents,cents:(BigInt(last.cents)+cents).toString()};
   else result.push({offsetCents:offset.toString(),cents:cents.toString()});
   require(result.length<=10000);cursor=end;
  }
 }
 return freeze(result);
}

function contained(available:readonly Slice[],selected:readonly Slice[]){
 let index=0;
 for(const part of selected){
  let cursor=BigInt(part.offsetCents);const end=cursor+BigInt(part.cents);
  while(cursor<end){
   while(index<available.length&&BigInt(available[index]!.offsetCents)+BigInt(available[index]!.cents)<=cursor)index++;
   const prior=available[index];require(prior&&BigInt(prior.offsetCents)<=cursor);
   const through=BigInt(prior.offsetCents)+BigInt(prior.cents);cursor=through<end?through:end;
  }
 }
}
const journal=(cents:string,reverse:boolean)=>Object.freeze([
 Object.freeze({purpose:'unidentified_inflow' as const,debitCents:reverse?'0':cents,creditCents:reverse?cents:'0'}),
 Object.freeze({purpose:'customer_funds' as const,debitCents:reverse?cents:'0',creditCents:reverse?'0':cents}),
]);

export function planUnclassifiedCustomerAttribution(binding:Binding,history:unknown,input:unknown){
 require(exact(input,['classificationId','customerId','fundLotId','effectiveOn','cents'])&&customerUuid(input.classificationId)&&customerUuid(input.customerId)&&customerUuid(input.fundLotId)&&customerDate(input.effectiveOn)&&positive(input.cents));
 const selection=planUnclassifiedInflowReturnRanges(binding,history,input.cents,input.effectiveOn);
 require(Array.isArray(history)&&!history.some(row=>row.id===input.classificationId));
 return Object.freeze({businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,
  classificationId:input.classificationId,customerId:input.customerId,fundLotId:input.fundLotId,effectiveOn:input.effectiveOn,cents:input.cents,
  ranges:selection.ranges,unidentifiedBefore:selection.unidentifiedBefore,unidentifiedAfter:selection.unidentifiedAfter,
  journal:journal(input.cents,false),newFundingOrigin:false as const,moneyMovementCents:'0' as const,postingAuthorized:false as const});
}

// Supplied availability must come from the authoritative descendant reader at
// the correction date. This domain plan is not proof of that reader's truth.
export function planUnclassifiedCustomerCorrection(binding:Binding,history:unknown,attribution:unknown,availability:unknown,input:unknown){
 const replay=replayUnclassifiedInflowRanges(binding,history);
 require(exact(attribution,['businessId','itemId','fundingOriginId','classificationId','customerId','fundLotId','effectiveOn','cents','ranges','sourceSha256'])
  &&attribution.businessId===binding.businessId&&attribution.itemId===binding.itemId&&attribution.fundingOriginId===binding.fundingOriginId
  &&customerUuid(attribution.classificationId)&&customerUuid(attribution.customerId)&&customerUuid(attribution.fundLotId)&&positive(attribution.cents)
  &&customerDate(attribution.effectiveOn)&&typeof attribution.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(attribution.sourceSha256));
 require(Array.isArray(history));const original=history.find(row=>row.id===attribution.classificationId),claim=replay.claims.find(row=>row.id===attribution.classificationId);
 const ranges=slices(attribution.ranges,binding.originalCents);
 require(original?.action==='classify'&&original.cause==='customer_payment'&&original.sourceSha256===attribution.sourceSha256
  &&original.effectiveOn===attribution.effectiveOn&&original.cents===attribution.cents&&sum(ranges).toString()===attribution.cents
  &&Array.isArray(original.ranges)&&ranges.length===original.ranges.length&&ranges.every((range,index)=>range.offsetCents===original.ranges[index].offsetCents&&range.cents===original.ranges[index].cents)&&claim);
 require(exact(input,['effectiveOn','cents'])&&customerDate(input.effectiveOn)&&positive(input.cents)&&input.effectiveOn>=attribution.effectiveOn&&input.effectiveOn<=binding.asOfOn);
 require(exact(availability,['businessId','customerId','fundLotId','effectiveOn','availableRanges'])&&availability.businessId===binding.businessId
  &&availability.customerId===attribution.customerId&&availability.fundLotId===attribution.fundLotId&&availability.effectiveOn===input.effectiveOn);
 const mapped=mapUnclassifiedCustomerOriginRanges(binding.originalCents,ranges,availability.availableRanges);contained(claim.remainingRanges,mapped);
 const selected=allocateCreditRanges({inclusiveCents:BigInt(binding.originalCents),netCents:BigInt(binding.originalCents),taxCents:0n,discountCents:0n},
  mapped.map(range=>({first:BigInt(range.offsetCents)+1n,last:BigInt(range.offsetCents)+BigInt(range.cents)})),BigInt(input.cents));
 const chosen=freeze(selected.ranges.map(range=>({offsetCents:(range.first-1n).toString(),cents:(range.last-range.first+1n).toString()})));
 return Object.freeze({businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,customerId:attribution.customerId,
  fundLotId:attribution.fundLotId,reversesId:attribution.classificationId,originalSourceSha256:attribution.sourceSha256,effectiveOn:input.effectiveOn,
  cents:input.cents,ranges:chosen,unidentifiedBefore:replay.unidentifiedCents,unidentifiedAfter:(BigInt(replay.unidentifiedCents)+BigInt(input.cents)).toString(),
  journal:journal(input.cents,true),newFundingOrigin:false as const,moneyMovementCents:'0' as const,postingAuthorized:false as const});
}
