import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
export const unclassifiedOutflowCauses=['ordinary_expense','fixed_asset','prepaid','owner_distribution','payable_settlement','debt_principal','tax_payable_settlement','transfer_dispatch','bank_error_return'] as const;
type Cause=typeof unclassifiedOutflowCauses[number];
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_OUTFLOW_RESOLUTION_HISTORY_REQUIRED');}
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const ordinal=(value:unknown):value is number=>Number.isInteger(value)&&Number(value)>=1&&Number(value)<=2147483647;
function datedCapacity(dates:readonly string[],original:bigint){
 const ordered=[...new Set(dates)].sort(),index=new Map(ordered.map((date,position)=>[date,position])),sum=Array<bigint>(ordered.length*4).fill(0n),minimum=[...sum],maximum=[...sum];
 function add(node:number,left:number,right:number,at:number,delta:bigint){
  if(left===right){sum[node]=sum[node]!+delta;minimum[node]=sum[node]!<0n?sum[node]!:0n;maximum[node]=sum[node]!>0n?sum[node]!:0n;return;}
  const middle=Math.floor((left+right)/2),a=node*2,b=a+1;if(at<=middle)add(a,left,middle,at,delta);else add(b,middle+1,right,at,delta);
  sum[node]=sum[a]!+sum[b]!;const low=sum[a]!+minimum[b]!,high=sum[a]!+maximum[b]!;minimum[node]=minimum[a]!<low?minimum[a]!:low;maximum[node]=maximum[a]!>high?maximum[a]!:high;
 }
 // Point updates maintain every effective-date prefix in O(log n), avoiding a
 // complete history scan after each committed group. Group components are atomic.
 return {add(date:string,delta:bigint){const at=index.get(date);require(at!==undefined);add(1,0,ordered.length-1,at,delta);},valid:()=>minimum[1]!>=-original&&maximum[1]!<=0n};
}
export {datedCapacity as createDatedConsumptionCapacity};
type Entry=Readonly<{id:string;businessId:string;itemId:string;operationId:string;eventId:string;groupSequence:string;eventSequence:number;componentSequence:number;action:'classify'|'reverse';cause:Cause;cents:string;effectiveOn:string;economicOn:string;reversesId:string|null;originalSourceSha256:string|null;sourceSha256:string;moneyEvidence:Readonly<{externalEvidenceId:string;moneyMovementId:string;signedCents:string}>|null}>;
// Replays supplied typed entries. Actual source/journal/evidence verification
// belongs to the retained command/collector; a JSON replay never authorizes it.
export function replayUnclassifiedOutflowResolutionCapacity(binding:unknown,input:unknown){
 require(exact(binding,['businessId','itemId','originalCents','actualOn','groupSequence','asOfOn'])&&customerUuid(binding.businessId)&&customerUuid(binding.itemId)&&positive(binding.originalCents)&&customerDate(binding.actualOn)&&customerVersion(binding.groupSequence)&&customerDate(binding.asOfOn)&&binding.actualOn<=binding.asOfOn&&Array.isArray(input)&&input.length<=10000);
 const original=BigInt(binding.originalCents),rootSequence=BigInt(binding.groupSequence),entries:Entry[]=[],ids=new Set<string>(),groups=new Map<string,{operationId:string;dates:Set<string>;hasReversal:boolean}>(),operations=new Map<string,string>(),events=new Map<string,string>(),positions=new Map<string,string>(),claims=new Map<string,{entry:Entry;remaining:bigint}>(),moneyIds=new Set<string>(),evidenceIds=new Set<string>();let unresolved=original,lastGroup=rootSequence,lastEvent=0,lastComponent=0;
 const dates=[binding.actualOn];for(const value of input){require(value&&typeof value==='object'&&!Array.isArray(value)&&customerDate((value as Record<string,unknown>).effectiveOn));dates.push((value as {effectiveOn:string}).effectiveOn);}const timeline=datedCapacity(dates,original);
 for(const value of input){
  require(exact(value,['id','businessId','itemId','operationId','eventId','groupSequence','eventSequence','componentSequence','action','cause','cents','effectiveOn','economicOn','reversesId','originalSourceSha256','sourceSha256','moneyEvidence'])&&customerUuid(value.id)&&!ids.has(value.id)&&value.businessId===binding.businessId&&value.itemId===binding.itemId&&customerUuid(value.operationId)&&customerUuid(value.eventId)&&customerVersion(value.groupSequence)&&ordinal(value.eventSequence)&&ordinal(value.componentSequence)&&(value.action==='classify'||value.action==='reverse')&&unclassifiedOutflowCauses.some(cause=>cause===value.cause)&&positive(value.cents)&&customerDate(value.effectiveOn)&&binding.actualOn<=value.effectiveOn&&value.effectiveOn<=binding.asOfOn&&customerDate(value.economicOn)&&value.economicOn<=binding.asOfOn&&digest(value.sourceSha256));
  const group=BigInt(value.groupSequence),event=value.eventSequence,component=value.componentSequence,amount=BigInt(value.cents);require(group>rootSequence&&(group>lastGroup||group===lastGroup&&(event>lastEvent||event===lastEvent&&component>lastComponent)));if(group>lastGroup)require(timeline.valid());lastGroup=group;lastEvent=event;lastComponent=component;
  const priorGroup=groups.get(value.groupSequence);if(priorGroup){require(priorGroup.operationId===value.operationId);priorGroup.dates.add(value.effectiveOn);priorGroup.hasReversal||=value.action==='reverse';require(!priorGroup.hasReversal||priorGroup.dates.size===1);}else groups.set(value.groupSequence,{operationId:value.operationId,dates:new Set([value.effectiveOn]),hasReversal:value.action==='reverse'});
  const operationGroup=operations.get(value.operationId);require(operationGroup===undefined||operationGroup===value.groupSequence);operations.set(value.operationId,value.groupSequence);
  const eventPosition=value.groupSequence+':'+event,eventMaterial=eventPosition+':'+value.operationId+':'+value.effectiveOn;require(!events.has(value.eventId)||events.get(value.eventId)===eventMaterial);events.set(value.eventId,eventMaterial);require(!positions.has(eventPosition)||positions.get(eventPosition)===value.eventId);positions.set(eventPosition,value.eventId);
  let moneyEvidence:Entry['moneyEvidence']=null;
  if(value.cause==='bank_error_return'){
   const money=value.moneyEvidence;require(exact(money,['externalEvidenceId','moneyMovementId','signedCents'])&&customerUuid(money.externalEvidenceId)&&customerUuid(money.moneyMovementId)&&!evidenceIds.has(money.externalEvidenceId)&&!moneyIds.has(money.moneyMovementId)&&money.signedCents===(value.action==='classify'?amount:-amount).toString());evidenceIds.add(money.externalEvidenceId);moneyIds.add(money.moneyMovementId);moneyEvidence=Object.freeze({externalEvidenceId:money.externalEvidenceId,moneyMovementId:money.moneyMovementId,signedCents:money.signedCents});
  }else require(value.moneyEvidence===null);
  const entry:Entry=Object.freeze({id:value.id,businessId:binding.businessId,itemId:binding.itemId,operationId:value.operationId,eventId:value.eventId,groupSequence:value.groupSequence,eventSequence:event,componentSequence:component,action:value.action,cause:value.cause as Cause,cents:value.cents,effectiveOn:value.effectiveOn,economicOn:value.economicOn,reversesId:value.reversesId as string|null,originalSourceSha256:value.originalSourceSha256 as string|null,sourceSha256:value.sourceSha256,moneyEvidence});
  if(entry.action==='classify'){
   require(entry.reversesId===null&&entry.originalSourceSha256===null&&amount<=unresolved);unresolved-=amount;claims.set(entry.id,{entry,remaining:amount});
  }else{
   require(customerUuid(entry.reversesId)&&digest(entry.originalSourceSha256));const parent=claims.get(entry.reversesId);require(parent&&parent.entry.cause===entry.cause&&parent.entry.sourceSha256===entry.originalSourceSha256&&parent.entry.effectiveOn<=entry.effectiveOn&&parent.entry.economicOn===entry.economicOn&&amount<=parent.remaining);parent.remaining-=amount;unresolved+=amount;require(unresolved<=original);
  }
  timeline.add(entry.effectiveOn,entry.action==='classify'?-amount:amount);ids.add(entry.id);entries.push(entry);
 }
 require(timeline.valid());
 const activeAllocations=Object.freeze([...claims.values()].filter(value=>value.remaining>0n).map(value=>Object.freeze({id:value.entry.id,cause:value.entry.cause,cents:value.remaining.toString(),sourceSha256:value.entry.sourceSha256}))),classified=original-unresolved;require(classified>=0n&&classified+unresolved===original&&activeAllocations.reduce((sum,row)=>sum+BigInt(row.cents),0n)===classified);
 return Object.freeze({profile:'crest.unclassified-outflow-resolution-capacity.v1' as const,businessId:binding.businessId,itemId:binding.itemId,originalCents:binding.originalCents,classifiedCents:classified.toString(),unresolvedCents:unresolved.toString(),state:unresolved===original?'unresolved' as const:unresolved===0n?'classified' as const:'partly_classified' as const,entries:Object.freeze(entries),activeAllocations,financialHistoryVerified:false as const,postingAuthorized:false as const,cleanCloseEligible:false as const,completeBooks:false as const});
}

const beforeLiabilitySettlements = Object.freeze([
  'owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch',
] as const);
const liabilitySettlements = Object.freeze([...beforeLiabilitySettlements,'debt_principal','tax_payable_settlement'] as const);

export function resolutionCauses(value: unknown) {
  if (!Array.isArray(value)) return null;
  const causes = value.length === beforeLiabilitySettlements.length ? beforeLiabilitySettlements : liabilitySettlements;
  return value.length === causes.length && causes.every((cause, index) => cause === value[index]) ? causes : null;
}
