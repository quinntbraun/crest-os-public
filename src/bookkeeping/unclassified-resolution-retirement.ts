import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
import {parseUnclassifiedExpenseRequest,parseUnclassifiedExpenseOutcome} from './unclassified-expense-contract.ts';
import {parseUnclassifiedCapitalRequest,parseUnclassifiedCapitalOutcome} from './unclassified-capital-contract.ts';
import {parseUnclassifiedBankReturnRequest,parseUnclassifiedBankReturnOutcome} from './unclassified-bank-return-contract.ts';
import {parseUnclassifiedPayableRequest,parseUnclassifiedPayableOutcome} from './unclassified-payable-contract.ts';
import {parseUnclassifiedTransferRequest,parseUnclassifiedTransferOutcome} from './unclassified-transfer-contract.ts';
export type ResolutionFamily='distribution'|'expense'|'capital'|'bank_return'|'payable'|'transfer';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_RESOLUTION_RETIREMENT_REQUIRED');}
function request(family:ResolutionFamily,value:unknown,business:string){switch(family){case 'transfer':return parseUnclassifiedTransferRequest(value,business);case 'distribution':return parseUnclassifiedDistributionRequest(value,business);case 'expense':return parseUnclassifiedExpenseRequest(value,business);case 'capital':return parseUnclassifiedCapitalRequest(value,business);case 'bank_return':return parseUnclassifiedBankReturnRequest(value,business);case 'payable':return parseUnclassifiedPayableRequest(value,business);default:throw Error('UNCLASSIFIED_RESOLUTION_RETIREMENT_REQUIRED');}}
export function parseResolutionRetirement(value:unknown,business:string,input:unknown,family:ResolutionFamily){
 const body=request(family,input,business);require(exact(value,['state','receipt'])&&value.state==='retired');const r=value.receipt;
 require(exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','itemId','resolutionId','family','body','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===business&&r.operationId===body.reference.operationId&&r.originalEpoch===body.reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.itemId===body.itemId&&r.resolutionId===body.reference.resolutionId&&r.family===family&&customerUuid(r.auditEventId)&&isDeepStrictEqual(request(family,r.body,business),body));
 return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId:business,operationId:r.operationId,originalEpoch:r.originalEpoch,reviewEpoch:r.reviewEpoch,itemId:r.itemId,resolutionId:r.resolutionId,family,body,auditEventId:r.auditEventId})});
}
// Explicit retirement seals one exact absent attempt. A returned result still
// needs the caller's COMMIT acknowledgment; neither lookup nor absence retries it.
export async function reviewUnclassifiedResolutionAttempt(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,reviewEpoch:string,family:ResolutionFamily,input:unknown,reason?:string){
 require(customerUuid(business)&&customerUuid(reviewEpoch)&&args.length===8&&args[7]===business&&customerUuid(args[2])&&(reason===undefined||financeAccountReviewReason(reason)));
 const authority=[...args],body=request(family,input,business),auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::text,$11::jsonb',values=[...authority,reviewEpoch,family,JSON.stringify(body)];
 const raw=reason===undefined?await query('SELECT crest_commands.review_fictional_unclassified_resolution_attempt('+auth+') AS result',values):await query('SELECT crest_commands.retire_fictional_unclassified_resolution_attempt('+auth+',$12::text) AS result',[...values,reason]);
 if(exact(raw,['state'])&&raw.state===(body.reference.recoveryEpoch===reviewEpoch?'absent':'review_required')){require(reason===undefined);return Object.freeze({state:raw.state as 'absent'|'review_required'});}
 if(exact(raw,['state','receipt'])&&raw.state==='retired')return parseResolutionRetirement(raw,business,body,family);
 const result=family==='transfer'?parseUnclassifiedTransferOutcome(raw,parseUnclassifiedTransferRequest(body,business)):family==='distribution'?parseUnclassifiedDistributionOutcome(raw,parseUnclassifiedDistributionRequest(body,business)):family==='expense'?parseUnclassifiedExpenseOutcome(raw,parseUnclassifiedExpenseRequest(body,business)):family==='capital'?parseUnclassifiedCapitalOutcome(raw,parseUnclassifiedCapitalRequest(body,business)):family==='bank_return'?parseUnclassifiedBankReturnOutcome(raw,parseUnclassifiedBankReturnRequest(body,business)):parseUnclassifiedPayableOutcome(raw,parseUnclassifiedPayableRequest(body,business));
 if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body));return result;
}
