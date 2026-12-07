// Supplied-source arithmetic only. The database reader must establish source
// completeness and current authority before any retained approval can use it.
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';

const maximum=9223372036854775807n;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_REVIEW_REQUIRED');}
function positive(value:unknown):value is string{return typeof value==='string'&&/^[1-9][0-9]{0,18}$/.test(value)&&BigInt(value)<=maximum;}
function evidence(value:unknown){
 require(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256));
 return Object.freeze({reference:value.reference,sha256:value.sha256});
}
function boundary(value:unknown){
 require(exact(value,['bookCents','remainingLotCents','controlBalanceCents'])&&Object.values(value).every(item=>typeof item==='string'&&/^(0|[1-9][0-9]{0,79})$/.test(item)));
 return Object.freeze({bookCents:value.bookCents as string,remainingLotCents:value.remainingLotCents as string,controlBalanceCents:value.controlBalanceCents as string});
}
// A retained attestation is a separate, source-bound owner decision. It cannot
// prove an owner supplied all activity or certify their entire personal account.
export function parseOwnerCustodyIntervalAttestation(value:unknown){
 require(exact(value,['scope','reviewed','evidence','reason'])&&value.scope==='crest_business_activity'&&typeof value.reviewed==='boolean'&&financeAccountReviewReason(value.reason));
 return Object.freeze({scope:'crest_business_activity' as const,reviewed:value.reviewed,evidence:evidence(value.evidence),reason:value.reason});
}
function calculateInterval(value:unknown,includeStartDate:boolean,allowEmptySourceWindow=false){
 require(exact(value,['schemaVersion','businessId','ownerId','channelId','accountId','fromExclusiveOn','throughOn','financeSequence','evidenceSequence','matchingSequence','sourceInventorySha256','opening','start','end','attestation','movements','exceptions'])&&value.schemaVersion===1);
 require([value.businessId,value.ownerId,value.channelId,value.accountId].every(customerUuid)&&customerDate(value.fromExclusiveOn)&&customerDate(value.throughOn)&&((includeStartDate||allowEmptySourceWindow)?value.fromExclusiveOn<=value.throughOn:value.fromExclusiveOn<value.throughOn));
 require([value.financeSequence,value.evidenceSequence,value.matchingSequence].every(item=>customerVersion(item,true)));
 require(typeof value.sourceInventorySha256==='string'&&/^[a-f0-9]{64}$/.test(value.sourceInventorySha256));
 const from=value.fromExclusiveOn as string,through=value.throughOn as string;
 require(exact(value.opening,['kind','id','sourceSha256'])&&(value.opening.kind==='approved_opening'||value.opening.kind==='prior_interval_review')&&customerUuid(value.opening.id)&&typeof value.opening.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(value.opening.sourceSha256));
 const start=boundary(value.start),end=boundary(value.end),attestation=parseOwnerCustodyIntervalAttestation(value.attestation);
 require(Array.isArray(value.movements)&&value.movements.length<=10000&&Array.isArray(value.exceptions)&&value.exceptions.length<=1000);
 const ids=new Set<string>(),exceptionIds=new Set<string>();let sliceCount=0;
 const exceptions=value.exceptions.map(row=>{
  require(exact(row,['id','reason','evidence'])&&customerUuid(row.id)&&!exceptionIds.has(row.id)&&financeAccountReviewReason(row.reason));exceptionIds.add(row.id);
  return Object.freeze({id:row.id,reason:row.reason,evidence:evidence(row.evidence)});
 }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 let bookChange=0n,external=0n,noncash=0n,outstandingStart=0n,outstandingEnd=0n;
 const timing:Readonly<{movementId:string;offsetCents:string;cents:string;atStartCents:string;atEndCents:string;expectedClearOn:string|null}>[]=[];
 const movements=value.movements.map(row=>{
  require(exact(row,['id','kind','eventId','sourceSha256','effectiveOn','signedCents','flow','evidence','settlements'])&&['custody_movement','receipt_gross','receipt_fee','noncash'].includes(row.kind as string)&&customerUuid(row.id)&&!ids.has(row.id)&&customerUuid(row.eventId)&&typeof row.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(row.sourceSha256)&&customerDate(row.effectiveOn)&&moneyChannelCents(row.signedCents)&&row.signedCents!=='0'&&(row.flow==='external'||row.flow==='noncash')&&Array.isArray(row.settlements));ids.add(row.id);
  require((row.kind==='noncash')===(row.flow==='noncash'));require(row.kind!=='receipt_gross'||BigInt(row.signedCents as string)>0n);require(row.kind!=='receipt_fee'||BigInt(row.signedCents as string)<0n);
  const cents=BigInt(row.signedCents as string),magnitude=cents<0n?-cents:cents,direction=cents<0n?-1n:1n,bookOn=row.effectiveOn as string;
  require(row.flow==='external'?row.settlements.length>0:row.settlements.length===0&&bookOn<=through);
  if((includeStartDate?bookOn>=from:bookOn>from)&&bookOn<=through){bookChange+=cents;if(row.flow==='noncash')noncash+=cents;}
  const settlements=row.settlements.map(item=>{
   require(++sliceCount<=20000&&exact(item,['offsetCents','cents','external','expectedClearOn','evidence'])&&typeof item.offsetCents==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(item.offsetCents)&&positive(item.cents));
   const offset=BigInt(item.offsetCents),size=BigInt(item.cents);require(offset+size<=magnitude);
   let externalOn:string|null=null,externalReference:Readonly<{envelopeId:string;revisionId:string;allocationId:string;allocationOffsetCents:string}>|null=null;
   if(item.external!==null){
    const ref=item.external;require(exact(ref,['envelopeId','revisionId','allocationId','allocationOffsetCents','externalOn','providerStatus'])&&[ref.envelopeId,ref.revisionId,ref.allocationId].every(customerUuid)&&typeof ref.allocationOffsetCents==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(ref.allocationOffsetCents)&&BigInt(ref.allocationOffsetCents)+size<=maximum&&customerDate(ref.externalOn)&&ref.providerStatus==='confirmed');
    // Actual allocation range overlap is checked below across all movements.
    externalOn=ref.externalOn;externalReference=Object.freeze({envelopeId:ref.envelopeId as string,revisionId:ref.revisionId as string,allocationId:ref.allocationId as string,allocationOffsetCents:ref.allocationOffsetCents});
   }
   require(item.expectedClearOn===null||customerDate(item.expectedClearOn));
   const bookAt=(date:string)=>bookOn<=date?1n:0n,externalAt=(date:string)=>externalOn!==null&&externalOn<=date?1n:0n;
   const atStart=direction*size*(includeStartDate?(bookOn<from?1n:0n)-(externalOn!==null&&externalOn<from?1n:0n):bookAt(from)-externalAt(from)),atEnd=direction*size*(bookAt(through)-externalAt(through));
   require(atEnd===0n?item.expectedClearOn===null:item.expectedClearOn!==null&&item.expectedClearOn>through);
   if(externalOn!==null&&(includeStartDate?externalOn>=from:externalOn>from)&&externalOn<=through)external+=direction*size;
   outstandingStart+=atStart;outstandingEnd+=atEnd;
   if(atStart!==0n||atEnd!==0n)timing.push(Object.freeze({movementId:row.id as string,offsetCents:item.offsetCents,cents:item.cents,atStartCents:atStart.toString(),atEndCents:atEnd.toString(),expectedClearOn:item.expectedClearOn as string|null}));
   return Object.freeze({offsetCents:item.offsetCents,cents:item.cents,external:externalReference===null?null:Object.freeze({...externalReference,externalOn:externalOn!,providerStatus:'confirmed' as const}),expectedClearOn:item.expectedClearOn as string|null,evidence:evidence(item.evidence)});
  }).sort((a,b)=>BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:BigInt(a.offsetCents)>BigInt(b.offsetCents)?1:0);
  if(row.flow==='external'){let next=0n;for(const item of settlements){require(BigInt(item.offsetCents)===next);next+=BigInt(item.cents);}require(next===magnitude&&(bookOn<=through||settlements.some(item=>item.external!==null&&item.external.externalOn<=through)));}
  return Object.freeze({id:row.id as string,kind:row.kind as 'custody_movement'|'receipt_gross'|'receipt_fee'|'noncash',eventId:row.eventId as string,sourceSha256:row.sourceSha256,effectiveOn:bookOn,signedCents:row.signedCents as string,flow:row.flow as 'external'|'noncash',evidence:evidence(row.evidence),settlements:Object.freeze(settlements)});
 }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const events=new Map<string,typeof movements>();
 for(const row of movements){const group=events.get(row.eventId)??[];group.push(row);events.set(row.eventId,group);}
 for(const group of events.values()){
  const gross=group.filter(row=>row.kind==='receipt_gross'),fees=group.filter(row=>row.kind==='receipt_fee');
  if(gross.length||fees.length)require(gross.length===1&&fees.length>0&&group.length===gross.length+fees.length&&group.every(row=>row.effectiveOn===gross[0]!.effectiveOn)&&group.reduce((sum,row)=>sum+BigInt(row.signedCents),0n)>=0n);
 }
 const allocationRanges=new Map<string,{from:bigint;to:bigint;binding:string}[]>();
 for(const movement of movements)for(const item of movement.settlements)if(item.external){
  const ref=item.external,key=ref.envelopeId+':'+ref.allocationId,ranges=allocationRanges.get(key)??[],binding=ref.revisionId+':'+ref.externalOn+':'+(BigInt(movement.signedCents)>0n?'increase':'decrease');
  ranges.push({from:BigInt(ref.allocationOffsetCents),to:BigInt(ref.allocationOffsetCents)+BigInt(item.cents),binding});allocationRanges.set(key,ranges);
 }
 for(const ranges of allocationRanges.values()){let previous=0n;for(const range of ranges.sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0)){require(range.binding===ranges[0]!.binding&&range.from>=previous);previous=range.to;}}
 const actualChange=BigInt(end.bookCents)-BigInt(start.bookCents),bridge=external+noncash+outstandingEnd-outstandingStart;
 const controls=Object.freeze({startLotsAndControlTie:start.bookCents===start.remainingLotCents&&start.bookCents===start.controlBalanceCents,endLotsAndControlTie:end.bookCents===end.remainingLotCents&&end.bookCents===end.controlBalanceCents,bookMovementChangeTies:actualChange===bookChange,custodyBridgeTies:actualChange===bridge,ownerReviewedActivity:attestation.reviewed,noRecordedExceptions:exceptions.length===0});
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId as string,ownerId:value.ownerId as string,channelId:value.channelId as string,accountId:value.accountId as string,fromExclusiveOn:from,throughOn:through,financeSequence:value.financeSequence as string,evidenceSequence:value.evidenceSequence as string,matchingSequence:value.matchingSequence as string,sourceInventorySha256:value.sourceInventorySha256,opening:Object.freeze({...value.opening}),start,end,attestation,movements:Object.freeze(movements),exceptions:Object.freeze(exceptions),timing:Object.freeze(timing.sort((a,b)=>a.movementId<b.movementId?-1:a.movementId>b.movementId?1:BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:1)),totals:Object.freeze({bookChangeCents:actualChange.toString(),suppliedMovementChangeCents:bookChange.toString(),externalCustodyCents:external.toString(),noncashCents:noncash.toString(),outstandingStartCents:outstandingStart.toString(),outstandingEndCents:outstandingEnd.toString(),bridgeCents:bridge.toString(),differenceCents:(actualChange-bridge).toString()}),controls,suppliedArithmeticVerified:Object.values(controls).every(Boolean),sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}

// Preserve the exact legacy schema1 exclusive calendar-day contract.
export function reviewOwnerCustodyInterval(value:unknown){return calculateInterval(value,false);}
// Initial-interval arithmetic only. A trusted source reader must bind this
// symbolic cutover to the approved opening and its same-date transaction roster.
export function reviewOwnerCustodyInitialInterval(value:unknown){
 require(exact(value,['schemaVersion','businessId','ownerId','channelId','accountId','cutover','throughOn','financeSequence','evidenceSequence','matchingSequence','sourceInventorySha256','opening','start','end','attestation','movements','exceptions'])&&value.schemaVersion===2);
 const cutover=value.cutover;
 require(exact(cutover,['kind','on','openingId','openingCommitSequence','sourceSha256'])&&cutover.kind==='approved_opening_before_activity'&&customerDate(cutover.on)&&customerUuid(cutover.openingId)&&customerVersion(cutover.openingCommitSequence)&&typeof cutover.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(cutover.sourceSha256));
 require(exact(value.opening,['kind','id','sourceSha256'])&&value.opening.kind==='approved_opening'&&value.opening.id===cutover.openingId&&customerVersion(value.financeSequence,true)&&BigInt(value.financeSequence)>=BigInt(cutover.openingCommitSequence));
 const {schemaVersion,cutover:omitted,...material}=value;void schemaVersion;void omitted;
 const result=calculateInterval({...material,schemaVersion:1,fromExclusiveOn:cutover.on},true),{fromExclusiveOn,...calculated}=result;void fromExclusiveOn;
 return Object.freeze({...calculated,schemaVersion:2 as const,cutover:Object.freeze({kind:'approved_opening_before_activity' as const,on:cutover.on,openingId:cutover.openingId,openingCommitSequence:cutover.openingCommitSequence,sourceSha256:cutover.sourceSha256}),startDateIncluded:true as const});
}

// Day-end source controls may coincide for a one-day initial period. This is
// only the nested source projection, never a saved schema1 interval approval.
export function reviewOwnerCustodyIntervalSourceWindow(value:unknown){return calculateInterval(value,false,true);}
