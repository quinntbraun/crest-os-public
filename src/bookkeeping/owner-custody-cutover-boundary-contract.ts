// Structural and arithmetic wire checks. Accept only after the server or browser
// has verified the actual PostgreSQL-jsonb digests; a hash string alone is not proof.
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_CUTOVER_BOUNDARY_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const cents=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,79})$/.test(value);
// Held167 only. The sequence is derived from the verified opening by the database;
// callers select a channel, never a date or a recording cutoff.
export function parseOwnerCustodyCutoverBoundaryWire(value:unknown,businessId:string,channelId:string){
 require(customerUuid(businessId)&&customerUuid(channelId)&&exact(value,['profile','businessId','channelId','accountId','ownerId','kind','cutoverId','approvalId','eventId','openingCommitSequence','cutoverOn','cutoverAt','timeZone','openingSourceSha256','openingPlanSha256','reviewState','boundary','openingPostingVerified','sourceCompletenessVerified','externalCoverageVerified','closeAuthorized','sourceSha256']));
 require(value.profile==='crest.owner-custody-cutover-boundary.v1'&&value.businessId===businessId&&value.channelId===channelId&&[value.accountId,value.ownerId,value.cutoverId,value.approvalId,value.eventId].every(customerUuid)&&value.kind==='cutover_before_ordinary_activity'&&customerVersion(value.openingCommitSequence)&&customerDate(value.cutoverOn));
 require(typeof value.cutoverAt==='string'&&/^\d{4}-\d{2}-\d{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.\d{1,6})?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$/.test(value.cutoverAt)&&customerDate(value.cutoverAt.slice(0,10))&&Number.isFinite(Date.parse(value.cutoverAt))&&typeof value.timeZone==='string'&&value.timeZone.length<=200);
 let localOn='';try{const parts=new Intl.DateTimeFormat('en-US',{timeZone:value.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value.cutoverAt));localOn=['year','month','day'].map(type=>parts.find(part=>part.type===type)?.value).join('-');}catch{require(false);}require(localOn===value.cutoverOn);
 require(hash(value.openingSourceSha256)&&hash(value.openingPlanSha256)&&(value.reviewState==='verified'||value.reviewState==='verified_zero')&&value.openingPostingVerified===true&&value.sourceCompletenessVerified===false&&value.externalCoverageVerified===false&&value.closeAuthorized===false&&hash(value.sourceSha256));
 const b=value.boundary;
 require(exact(b,['on','bookCents','remainingLotCents','controlBalanceCents','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'])&&b.on===value.cutoverOn&&cents(b.bookCents)&&b.bookCents===b.remainingLotCents&&b.bookCents===b.controlBalanceCents&&b.lotsAndControlTie===true&&b.currentRangeHistoryVerified===true&&hash(b.lotSourceSha256)&&hash(b.journalSourceSha256));
 require(Number.isSafeInteger(b.lotCount)&&(b.lotCount as number)>=0&&(b.lotCount as number)<=10000&&Number.isSafeInteger(b.rangeCount)&&(b.rangeCount as number)>=0&&(b.rangeCount as number)<=20000);
 const sourceSha256=value.sourceSha256;
 return Object.freeze({profile:'crest.owner-custody-cutover-boundary.v1' as const,businessId,channelId,accountId:value.accountId as string,ownerId:value.ownerId as string,kind:'cutover_before_ordinary_activity' as const,
 cutoverId:value.cutoverId as string,approvalId:value.approvalId as string,eventId:value.eventId as string,openingCommitSequence:value.openingCommitSequence,cutoverOn:value.cutoverOn,cutoverAt:value.cutoverAt,timeZone:value.timeZone,
 openingSourceSha256:value.openingSourceSha256,openingPlanSha256:value.openingPlanSha256,reviewState:value.reviewState,sourceSha256,
 boundary:Object.freeze({on:b.on as string,bookCents:b.bookCents,remainingLotCents:b.remainingLotCents as string,controlBalanceCents:b.controlBalanceCents as string,lotCount:b.lotCount as number,rangeCount:b.rangeCount as number,lotSourceSha256:b.lotSourceSha256,journalSourceSha256:b.journalSourceSha256,lotsAndControlTie:true as const,currentRangeHistoryVerified:true as const}),
 openingPostingVerified:true as const,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
