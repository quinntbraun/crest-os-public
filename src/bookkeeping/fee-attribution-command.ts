import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
import {parseFeeAttributionSave,parseFeeAttributionOperation,parseFeeAttributionOutcome} from './fee-attribution-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('FEE_ATTRIBUTION_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));return Object.freeze([...args]);}
// The caller owns the acknowledged finance transaction. Never retry a submitted save.
export async function saveFeeAttribution(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),request=parseFeeAttributionSave(input,businessId);require(request.operation.recoveryEpoch===epoch);const body=JSON.stringify(request.body);
 const result=parseFeeAttributionOutcome(await query('SELECT crest_commands.attribute_fictional_embedded_fee('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority,epoch,request.operation.operationId,body]),businessId,request.operation,epoch,'save');
 if(result.state==='committed'){const r=result.receipt,b=request.body;require(r.eventId===b.eventId&&r.journalLineId===b.journalLineId&&r.cents===b.cents&&r.reason===b.reason&&r.feeEvidence.reference===b.feeEvidence.reference&&r.feeEvidence.sha256===b.feeEvidence.sha256&&economicFeeIdentityKey(r.economicFee,businessId)===economicFeeIdentityKey(b.economicFee,businessId));}return result;
}
export async function recoverFeeAttribution(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 const authority=scope(args,businessId,reviewEpoch),operation=parseFeeAttributionOperation(input);require(reason===undefined||financeAccountReviewReason(reason));const values=[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.componentId];
 const raw=reason===undefined?await query('SELECT crest_commands.lookup_fictional_fee_attribution_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid) AS result',values):await query('SELECT crest_commands.retire_fictional_fee_attribution_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...values,reason]);return parseFeeAttributionOutcome(raw,businessId,operation,reviewEpoch,reason===undefined?'lookup':'retire');
}
