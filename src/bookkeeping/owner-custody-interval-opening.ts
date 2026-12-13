import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOwnerCustodyIntervalReceipts} from './owner-custody-interval-receipts.ts';
import {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_INTERVAL_OPENING_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function parseOwnerCustodyIntervalOpening(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerCustodyIntervalRequest>,sourceWindow?:'initial_cutover_source'){
 require(value!==null&&typeof value==='object'&&!Array.isArray(value));const raw=value as Record<string,unknown>;
 require(raw.schemaVersion===4&&raw.registeredCustodySourcesVerified===true&&Number.isSafeInteger(raw.retainedMovementCount)&&Array.isArray(raw.movements)&&raw.retainedMovementCount===raw.movements.length);
 require(raw.fundingBridgeVerified===true&&Array.isArray(raw.fundingBridge)&&Array.isArray(raw.fundingSplits)&&raw.fundingBridge.length===raw.fundingSplits.length);
 const {openingBasis,retainedMovementCount:count,registeredCustodySourcesVerified:verified,fundingBridge,fundingBridgeVerified,...prior}=raw;
 const base=parseOwnerCustodyIntervalReceipts({...prior,schemaVersion:3},businessId,request,sourceWindow);
 const ids=new Set<string>(),events=new Set<string>();
 const funding=(fundingBridge as unknown[]).map(row=>{
  require(exact(row,['id','eventId','sourceId','sourceKind','effectiveOn','sourceTotalCents','custodyCents','personalCents','personalKind','sourceSha256'])&&[row.id,row.eventId,row.sourceId].every(customerUuid)&&!ids.has(row.id as string)&&!events.has(row.eventId as string)&&(row.sourceKind==='expense'||row.sourceKind==='fee')&&customerDate(row.effectiveOn)&&customerVersion(row.sourceTotalCents)&&customerVersion(row.custodyCents,true)&&customerVersion(row.personalCents)&&(row.personalKind==='contribution'||row.personalKind==='reimbursement_due')&&hash(row.sourceSha256));
  ids.add(row.id as string);events.add(row.eventId as string);require(BigInt(row.custodyCents)+BigInt(row.personalCents)===BigInt(row.sourceTotalCents));
  const original=(raw.fundingSplits as unknown[]).find(part=>part!==null&&typeof part==='object'&&'id' in part&&part.id===row.id);
  require(exact(original,['id','eventId','ownerId','custodyCents','personalCents','personalKind','expenseId','feeId'])&&original.eventId===row.eventId&&original.ownerId===base.ownerId&&original.custodyCents===row.custodyCents&&original.personalCents===row.personalCents&&original.personalKind===row.personalKind&&(row.sourceKind==='expense'?original.expenseId===row.sourceId&&original.feeId===null:original.feeId===row.sourceId&&original.expenseId===null));
  const movements=(raw.movements as Record<string,unknown>[]).filter(part=>part.eventId===row.eventId);
  require(row.custodyCents==='0'?movements.length===0:movements.length===1&&movements[0]!.direction==='decrease'&&movements[0]!.flow==='external'&&movements[0]!.effectiveOn===row.effectiveOn&&movements[0]!.cents===row.custodyCents&&movements[0]!.cause===(row.sourceKind==='expense'?'cost':'fee'));
  return Object.freeze({id:row.id as string,eventId:row.eventId as string,sourceId:row.sourceId as string,sourceKind:row.sourceKind,effectiveOn:row.effectiveOn,sourceTotalCents:row.sourceTotalCents,custodyCents:row.custodyCents,personalCents:row.personalCents,personalKind:row.personalKind,sourceSha256:row.sourceSha256});
 });
 require(exact(openingBasis,['kind','id','approvalId','eventId','on','accountId','channelId','ownerId','sourceSha256','planSha256','reviewState'])&&openingBasis.kind==='approved_opening'&&[openingBasis.id,openingBasis.approvalId,openingBasis.eventId].every(customerUuid)&&customerDate(openingBasis.on)&&openingBasis.on<=base.fromExclusiveOn&&openingBasis.accountId===base.accountId&&openingBasis.channelId===base.channelId&&openingBasis.ownerId===base.ownerId&&hash(openingBasis.sourceSha256)&&hash(openingBasis.planSha256)&&(openingBasis.reviewState==='verified'||openingBasis.reviewState==='verified_zero'));
 return Object.freeze({...base,opening:Object.freeze({kind:'approved_opening' as const,id:openingBasis.id as string,approvalId:openingBasis.approvalId as string,eventId:openingBasis.eventId as string,on:openingBasis.on,accountId:base.accountId,channelId:base.channelId,ownerId:base.ownerId,sourceSha256:openingBasis.sourceSha256,planSha256:openingBasis.planSha256,reviewState:openingBasis.reviewState}),fundingBridge:Object.freeze(funding),fundingBridgeVerified:fundingBridgeVerified as true,retainedMovementCount:count as number,registeredCustodySourcesVerified:verified as true});
}
export async function readOwnerCustodyIntervalOpening(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const request=parseOwnerCustodyIntervalRequest(value);
 return parseOwnerCustodyIntervalOpening(await query('SELECT crest_commands.read_fictional_owner_custody_interval_opening_inventory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date,$11::date) AS result',[...args,request.channelId,request.fromExclusiveOn,request.throughOn]),businessId,request);
}
