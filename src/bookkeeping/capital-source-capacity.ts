import {customerDate,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {createDatedConsumptionCapacity} from './unclassified-outflow-resolution-capacity.ts';

type Change=Readonly<{id:string;kind:'basis_reverse'|'recognize'|'recognition_reverse';cents:string;effectiveOn:string;groupSequence:string}>;
function require(value:unknown):asserts value{if(!value)throw Error('CAPITAL_SOURCE_CAPACITY_REQUIRED');}
// Reuse the existing exact dated-prefix tree; money remains integer cents.
export function replayCapitalSourceCapacity(root:Readonly<{basisCents:string;residualCents:string;startsOn:string;groupSequence:string;asOfOn:string}>,changes:readonly Change[]){
 require(isFinanceCents(root.basisCents)&&root.basisCents!=='0'&&isFinanceCents(root.residualCents)&&BigInt(root.residualCents)<=BigInt(root.basisCents)&&customerDate(root.startsOn)&&customerDate(root.asOfOn)&&root.startsOn<=root.asOfOn&&customerVersion(root.groupSequence)&&Array.isArray(changes)&&changes.length<=20000);
 const original=BigInt(root.basisCents),residual=BigInt(root.residualCents),dates=[root.startsOn,...changes.map(change=>change.effectiveOn)];
 const free=createDatedConsumptionCapacity(dates,original-residual),recognizedDates=createDatedConsumptionCapacity(dates,original),ids=new Set<string>();
 const latestBasisDate=changes.filter(change=>change.kind==='basis_reverse').map(change=>change.effectiveOn).sort().at(-1);
 let basis=original,recognized=0n,last:bigint|null=null,released=false;
 for(const change of changes){
  require(customerUuid(change.id)&&!ids.has(change.id)&&['basis_reverse','recognize','recognition_reverse'].includes(change.kind)&&isFinanceCents(change.cents)&&change.cents!=='0'&&customerDate(change.effectiveOn)&&change.effectiveOn>=root.startsOn&&change.effectiveOn<=root.asOfOn&&customerVersion(change.groupSequence));
  const sequence=BigInt(change.groupSequence);require(sequence>BigInt(root.groupSequence)&&(last===null||sequence>=last));
  if(last!==null&&sequence!==last)require(free.valid()&&recognizedDates.valid());last=sequence;ids.add(change.id);
  const amount=BigInt(change.cents),delta=change.kind==='basis_reverse'?0n:change.kind==='recognize'?amount:-amount;
  if(change.kind==='basis_reverse')basis-=amount;else recognized+=delta;
  require(basis>=0n&&recognized>=0n&&recognized<=basis&&(basis===0n||basis-recognized>=residual));
  free.add(change.effectiveOn,change.kind==='basis_reverse'?-amount:-delta);recognizedDates.add(change.effectiveOn,-delta);
  // A fully removed basis releases its reserve at the final effective basis
  // correction date, preserving every historical carrying-value prefix.
  if(basis===0n&&!released){require(latestBasisDate);free.add(latestBasisDate,residual);released=true;}
 }
 require(free.valid()&&recognizedDates.valid());const available=basis-recognized-residual;
 return Object.freeze({basisCents:basis.toString(),recognizedCents:recognized.toString(),residualCents:residual.toString(),availableCents:(available>0n?available:0n).toString(),recordedCarryingCents:(basis-recognized).toString(),verifiedCarryingValue:false as const});
}
