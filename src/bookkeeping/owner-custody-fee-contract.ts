import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseMoneyAccountFeeSave,parseMoneyAccountFeeOperation,parseMoneyAccountFeeReceipt,parseMoneyAccountFeeOutcome} from './money-account-fee-command-contract.ts';
import type {MoneyAccountFeeOperation} from './money-account-fee-command-contract.ts';
import {parseCustodyExpenseSlices} from './expenses/owner-custody-expense-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('OWNER_CUSTODY_FEE_COMMAND_REVIEW_REQUIRED');}
function slices(value:unknown){
 const parsed=[...parseCustodyExpenseSlices(value)].sort((a,b)=>a.lotId<b.lotId?-1:a.lotId>b.lotId?1:BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:BigInt(a.offsetCents)>BigInt(b.offsetCents)?1:0);
 return Object.freeze(parsed);
}
// Whole-custody funding is explicit. An uncovered remainder never silently
// becomes personal funding, another expense or a dedicated bank movement.
export function parseOwnerCustodyFeeSave(value:unknown,businessId:string){
 require(exact(value,['operation','body'])&&exact(value.body,['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices']));
 const {selectedSlices,...base}=value.body,core=parseMoneyAccountFeeSave({operation:value.operation,body:base},businessId),selected=slices(selectedSlices);
 require(selected.reduce((sum,part)=>sum+BigInt(part.cents),0n)===BigInt(core.body.cents));
 return Object.freeze({...core,body:Object.freeze({...core.body,selectedSlices:selected})});
}
export function parseOwnerCustodyFeeReceipt(value:unknown,businessId:string,operation:MoneyAccountFeeOperation){
 require(exact(value,['schemaVersion','businessId','feeId','componentId','operationId','eventId','actualOn','channelId','channelVersion','cents','sourceSha256','economicFee','feeEvidence','reason','custody'])&&value.schemaVersion===2);
 const {custody,...base}=value,core=parseMoneyAccountFeeReceipt({...base,schemaVersion:1},businessId,operation);
 require(exact(custody,['movementId','cents','selectedSlices'])&&customerUuid(custody.movementId)&&custody.cents===core.cents);
 const selected=slices(custody.selectedSlices);require(selected.reduce((sum,part)=>sum+BigInt(part.cents),0n)===BigInt(core.cents));
 return Object.freeze({...core,schemaVersion:2 as const,custody:Object.freeze({movementId:custody.movementId,cents:core.cents,selectedSlices:selected})});
}
export function parseOwnerCustodyFeeOutcome(value:unknown,businessId:string,operation:MoneyAccountFeeOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 operation=parseMoneyAccountFeeOperation(operation);require(customerUuid(businessId)&&customerUuid(reviewEpoch));
 if(exact(value,['state','receipt'])&&value.state==='committed')return Object.freeze({state:'committed' as const,receipt:parseOwnerCustodyFeeReceipt(value.receipt,businessId,operation)});
 const result=parseMoneyAccountFeeOutcome(value,businessId,operation,reviewEpoch,mode);require(result.state!=='committed');return result;
}
