import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_BOUNDARIES_REQUIRED');}
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(value);
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function parseOwnerCustodyIntervalRequest(value:unknown,sourceWindow?:'initial_cutover_source'){
 require(exact(value,['channelId','fromExclusiveOn','throughOn'])&&customerUuid(value.channelId)&&customerDate(value.fromExclusiveOn)&&customerDate(value.throughOn)&&(sourceWindow==='initial_cutover_source'?value.fromExclusiveOn<=value.throughOn:value.fromExclusiveOn<value.throughOn));
 return Object.freeze({channelId:value.channelId,fromExclusiveOn:value.fromExclusiveOn,throughOn:value.throughOn});
}
function boundary(value:unknown,on:string){
 require(exact(value,['on','bookCents','remainingLotCents','controlBalanceCents','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'])&&value.on===on&&amount(value.bookCents)&&amount(value.remainingLotCents)&&amount(value.controlBalanceCents));
 require(Number.isSafeInteger(value.lotCount)&&(value.lotCount as number)>=0&&(value.lotCount as number)<=10000&&Number.isSafeInteger(value.rangeCount)&&(value.rangeCount as number)>=0&&(value.rangeCount as number)<=20000&&hash(value.lotSourceSha256)&&hash(value.journalSourceSha256)&&value.currentRangeHistoryVerified===true);
 const tie=BigInt(value.bookCents)>=0n&&value.bookCents===value.remainingLotCents&&value.bookCents===value.controlBalanceCents;
 require(value.lotsAndControlTie===tie);
 return Object.freeze({on,bookCents:value.bookCents,remainingLotCents:value.remainingLotCents,controlBalanceCents:value.controlBalanceCents,lotCount:value.lotCount as number,rangeCount:value.rangeCount as number,lotSourceSha256:value.lotSourceSha256,journalSourceSha256:value.journalSourceSha256,lotsAndControlTie:tie,currentRangeHistoryVerified:true as const});
}
// Extract only checked boundary controls; unparsed movement/evidence rows never
// become trusted source data merely because they accompanied this response.
export function parseOwnerCustodyIntervalBoundaries(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 require(customerUuid(businessId));const sent=parseOwnerCustodyIntervalRequest(request,sourceWindow);
 require(exact(value,['schemaVersion','purpose','businessId','channelId','ownerId','accountId','fromExclusiveOn','throughOn','financeSequence','evidenceSequence','matchingSequence','startBookCents','endBookCents','movements','embeddedReceipts','fundingSplits','envelopes','sourceInventoryRead','sourceCompletenessVerified','externalCoverageVerified','closeAuthorized','sourceInventorySha256','boundaries'])&&value.schemaVersion===2&&value.purpose==='owner.custody.interval.inventory'&&value.businessId===businessId&&value.channelId===sent.channelId&&value.fromExclusiveOn===sent.fromExclusiveOn&&value.throughOn===sent.throughOn&&customerUuid(value.ownerId)&&customerUuid(value.accountId)&&hash(value.sourceInventorySha256));
 require(value.sourceInventoryRead===true&&value.sourceCompletenessVerified===false&&value.externalCoverageVerified===false&&value.closeAuthorized===false&&exact(value.boundaries,['start','end']));
 for(const name of ['financeSequence','evidenceSequence','matchingSequence']as const)require(typeof value[name]==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(value[name])&&BigInt(value[name])<=9223372036854775807n);
 for(const [name,limit]of [['movements',10000],['embeddedReceipts',10000],['fundingSplits',10000],['envelopes',1000]]as const)require(Array.isArray(value[name])&&value[name].length<=limit);
 const start=boundary(value.boundaries.start,sent.fromExclusiveOn),end=boundary(value.boundaries.end,sent.throughOn);require(value.startBookCents===start.bookCents&&value.endBookCents===end.bookCents);
 return Object.freeze({businessId,channelId:sent.channelId,ownerId:value.ownerId,accountId:value.accountId,fromExclusiveOn:sent.fromExclusiveOn,throughOn:sent.throughOn,financeSequence:value.financeSequence as string,evidenceSequence:value.evidenceSequence as string,matchingSequence:value.matchingSequence as string,sourceInventorySha256:value.sourceInventorySha256,start,end,boundariesVerified:start.lotsAndControlTie&&end.lotsAndControlTie,sourceCompletenessVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
}
// Held163 command. No normal route or runtime permission is enabled by this adapter.
export async function readOwnerCustodyIntervalBoundaries(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const request=parseOwnerCustodyIntervalRequest(value);
 const result=await query('SELECT crest_commands.read_fictional_owner_custody_interval_boundary_inventory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date,$11::date) AS result',[...args,request.channelId,request.fromExclusiveOn,request.throughOn]);
 return parseOwnerCustodyIntervalBoundaries(result,businessId,request);
}
