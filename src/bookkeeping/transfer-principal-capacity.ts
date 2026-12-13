import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {identifiedTransferArrival,identifiedTransferTotals} from './identified-transfer-arrivals.ts';
function require(value:unknown):asserts value{if(!value)throw Error('TRANSFER_PRINCIPAL_HISTORY_REQUIRED');}
const digest=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
// A P34 dispatch reuses the original withdrawal's money. Only later arrivals or
// returns contain new positive money; correcting the dispatch is noncash.
// This replay verifies supplied capacity, never database sources or authority.
export function replayTransferPrincipalCapacity(binding:unknown,input:unknown){
 require(exact(binding,['businessId','transferId','dispatchResolutionId','dispatchSourceSha256','originalCents','dispatchOn','groupSequence','asOfOn'])&&customerUuid(binding.businessId)&&customerUuid(binding.transferId)&&customerUuid(binding.dispatchResolutionId)&&digest(binding.dispatchSourceSha256)&&isFinanceCents(binding.originalCents)&&binding.originalCents!=='0'&&customerDate(binding.dispatchOn)&&customerDate(binding.asOfOn)&&binding.dispatchOn<=binding.asOfOn&&customerVersion(binding.groupSequence)&&Array.isArray(input)&&input.length<=20000);
 const business=binding.businessId,transfer=binding.transferId,dispatchOn=binding.dispatchOn,asOfOn=binding.asOfOn,sourceSha=binding.dispatchSourceSha256,original=BigInt(binding.originalCents),rootSequence=BigInt(binding.groupSequence),sources=new Set<string>(),events=new Set<string>(),operations=new Set<string>(),movementIds=new Set<string>(),evidenceIds=new Set<string>();let last=rootSequence,reversed=0n,settled=0n,net=0n,fees=0n;
 const identified=identifiedTransferTotals();
 const byDate=new Map<string,bigint>();
 const entries=input.map((value:unknown)=>{
  require(exact(value,['id','businessId','transferId','operationId','eventId','groupSequence','kind','effectiveOn','grossCents','netCents','feeState','feeCents','originalSourceSha256','sourceSha256','moneyEvidence'])&&customerUuid(value.id)&&!sources.has(value.id)&&value.businessId===business&&value.transferId===transfer&&customerUuid(value.operationId)&&!operations.has(value.operationId)&&customerUuid(value.eventId)&&!events.has(value.eventId)&&customerVersion(value.groupSequence)&&BigInt(value.groupSequence)>last&&customerDate(value.effectiveOn)&&dispatchOn<=value.effectiveOn&&value.effectiveOn<=asOfOn&&isFinanceCents(value.grossCents)&&value.grossCents!=='0'&&digest(value.sourceSha256));
  const gross=BigInt(value.grossCents);let moneyEvidence:Readonly<{moneyMovementId:string;externalEvidenceId:string;signedCents:string}>|null=null;
  let used=gross;
  if(value.kind==='inflow_arrival'||value.kind==='inflow_release'){
   used=identified.add(identifiedTransferArrival(value,business,transfer));
   settled+=used;net+=used;
  }else if(value.kind==='dispatch_reversal'){
   require(value.netCents===null&&value.feeState===null&&value.feeCents===null&&value.originalSourceSha256===sourceSha&&value.moneyEvidence===null);reversed+=gross;
  }else{
   require((value.kind==='arrival'||value.kind==='return')&&value.originalSourceSha256===null&&isFinanceCents(value.netCents)&&isFinanceCents(value.feeCents)&&(value.feeState==='confirmed'||value.feeState==='unconfirmed'&&value.feeCents==='0')&&BigInt(value.netCents)+BigInt(value.feeCents)===gross);
   if(value.netCents==='0')require(value.moneyEvidence===null);
   else{const money=value.moneyEvidence;require(exact(money,['moneyMovementId','externalEvidenceId','signedCents'])&&customerUuid(money.moneyMovementId)&&customerUuid(money.externalEvidenceId)&&!movementIds.has(money.moneyMovementId)&&!evidenceIds.has(money.externalEvidenceId)&&money.signedCents===value.netCents);movementIds.add(money.moneyMovementId);evidenceIds.add(money.externalEvidenceId);moneyEvidence=Object.freeze({moneyMovementId:money.moneyMovementId,externalEvidenceId:money.externalEvidenceId,signedCents:money.signedCents});}
   settled+=gross;net+=BigInt(value.netCents);fees+=BigInt(value.feeCents);
  }
  byDate.set(value.effectiveOn,(byDate.get(value.effectiveOn)??0n)+used);
  require(reversed+settled<=original);sources.add(value.id);events.add(value.eventId);operations.add(value.operationId);last=BigInt(value.groupSequence);
  return Object.freeze({id:value.id,businessId:business,transferId:transfer,operationId:value.operationId,eventId:value.eventId,groupSequence:value.groupSequence,kind:value.kind as 'dispatch_reversal'|'arrival'|'return'|'inflow_arrival'|'inflow_release',effectiveOn:value.effectiveOn,grossCents:value.grossCents,netCents:value.netCents as string|null,feeState:value.feeState as 'confirmed'|'unconfirmed'|null,feeCents:value.feeCents as string|null,originalSourceSha256:value.originalSourceSha256 as string|null,sourceSha256:value.sourceSha256,moneyEvidence});
 });
 let remaining=original;
 for(const day of [...byDate.keys()].sort()){
  remaining-=byDate.get(day)!;
  require(remaining>=0n&&remaining<=original);
 }
 require(net+fees===settled);
 return Object.freeze({profile:'crest.transfer-principal-capacity.v1' as const,businessId:business,transferId:transfer,originalCents:binding.originalCents,reversedDispatchCents:reversed.toString(),currentPrincipalCents:(original-reversed).toString(),settledPrincipalCents:settled.toString(),netMoneyReceivedCents:net.toString(),confirmedFeeCents:fees.toString(),remainingTransitCents:(original-reversed-settled).toString(),entries:Object.freeze(entries),financialHistoryVerified:false as const,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
