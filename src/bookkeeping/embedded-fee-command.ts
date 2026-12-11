import 'server-only';
import {recoverSingleEmbeddedFeeOriginal} from './embedded-fee-original.ts';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';
export {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';
import {saveFeeAttribution} from './fee-attribution-command.ts';
function require(value:unknown):asserts value{if(!value)throw Error('EMBEDDED_FEE_COMMAND_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
// Caller owns the same transaction as the original source write. Identity failure
// must abort that transaction; no source or attribution is independently committed.
export async function attributeSingleEmbeddedFee(query:Query,args:unknown[],businessId:string,epoch:string,eventId:string,feeCents:string|null,attribution:ReturnType<typeof sealSingleEmbeddedFeeIdentity>){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch)&&customerUuid(eventId));
 if(!attribution){require(feeCents===null||feeCents==='0');return null;}require(isFinanceCents(feeCents)&&feeCents!=='0');
 const original=await recoverSingleEmbeddedFeeOriginal(query,[...args],businessId,epoch,eventId,feeCents,attribution);if(original)return original;
 const authority=Object.freeze([...args]),raw=await query('SELECT crest_commands.read_fictional_embedded_fee_sources($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...authority,epoch,eventId]);
 require(exact(raw,['schemaVersion','businessId','eventId','lines'])&&raw.schemaVersion===1&&raw.businessId===businessId&&raw.eventId===eventId&&Array.isArray(raw.lines)&&raw.lines.length===1);const line=raw.lines[0];require(exact(line,['eventId','journalLineId','cents','sourceSha256'])&&line.eventId===eventId&&customerUuid(line.journalLineId)&&line.cents===feeCents&&typeof line.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(line.sourceSha256));
 const saved=await saveFeeAttribution(query,[...authority],businessId,epoch,{operation:{operationId:attribution.operationId,recoveryEpoch:epoch,componentId:attribution.componentId},body:{componentId:attribution.componentId,eventId,journalLineId:line.journalLineId,expectedRemainingCents:line.cents,cents:line.cents,economicFee:attribution.economicFee,feeEvidence:attribution.feeEvidence,reason:attribution.reason}});
 require(saved.state==='committed'&&saved.receipt.sourceSha256===line.sourceSha256);return saved.receipt;
}
