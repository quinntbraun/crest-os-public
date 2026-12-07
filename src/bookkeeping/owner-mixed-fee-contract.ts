import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseCustodyExpenseSlices} from './expenses/owner-custody-expense-contract.ts';
import {parseOwnerPersonalFundingFields} from './owner-personal-funding-contract.ts';
import {parseMoneyAccountFeeSave,parseMoneyAccountFeeReceipt,parseMoneyAccountFeeOperation,parseMoneyAccountFeeOutcome} from './money-account-fee-command-contract.ts';
import type {MoneyAccountFeeOperation} from './money-account-fee-command-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('OWNER_MIXED_FEE_COMMAND_REVIEW_REQUIRED');}
function slices(value:unknown){
 return Object.freeze([...parseCustodyExpenseSlices(value,true)].sort((a,b)=>a.lotId<b.lotId?-1:a.lotId>b.lotId?1:BigInt(a.offsetCents)<BigInt(b.offsetCents)?-1:BigInt(a.offsetCents)>BigInt(b.offsetCents)?1:0));
}
// Unregistered161 contract. Personal funding must be explicitly elected even
// when custody is zero; no bank movement or P12 expense is invented.
export function parseOwnerMixedFeeSave(value:unknown,businessId:string){
 require(exact(value,['operation','body'])&&exact(value.body,['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices','personalFunding'])
  &&exact(value.body.personalFunding,['kind','cents','mappingId','confirmed','evidence','reason']));
 const {selectedSlices,personalFunding,...base}=value.body,core=parseMoneyAccountFeeSave({operation:value.operation,body:base},businessId);
 const selected=slices(selectedSlices),funding=parseOwnerPersonalFundingFields(personalFunding);
 require(selected.reduce((sum,part)=>sum+BigInt(part.cents),BigInt(funding.cents))===BigInt(core.body.cents));
 return Object.freeze({...core,body:Object.freeze({...core.body,selectedSlices:selected,personalFunding:funding})});
}
export function parseOwnerMixedFeeReceipt(value:unknown,businessId:string,operation:MoneyAccountFeeOperation){
 require(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','feeId','componentId','operationId','eventId','actualOn','channelId','channelVersion','cents','sourceSha256','economicFee','feeEvidence','reason','custody','personalFunding'])&&value.schemaVersion===3);
 const {custody,personalFunding,...base}=value,core=parseMoneyAccountFeeReceipt({...base,schemaVersion:1},businessId,operation);
 require(exact(custody,['movementId','cents','selectedSlices'])&&isFinanceCents(custody.cents)
  &&(custody.cents==='0'?custody.movementId===null:customerUuid(custody.movementId))
  &&exact(personalFunding,['kind','cents','mappingId','confirmed','evidence','reason','splitId','originId','ownerId','accountId'])
  &&customerUuid(personalFunding.splitId)&&customerUuid(personalFunding.originId)&&customerUuid(personalFunding.ownerId)&&customerUuid(personalFunding.accountId));
 const selected=slices(custody.selectedSlices),funding=parseOwnerPersonalFundingFields(personalFunding);
 require(selected.reduce((sum,part)=>sum+BigInt(part.cents),0n)===BigInt(custody.cents)&&BigInt(custody.cents)+BigInt(funding.cents)===BigInt(core.cents));
 return Object.freeze({...core,schemaVersion:3 as const,custody:Object.freeze({movementId:custody.movementId,cents:custody.cents,selectedSlices:selected}),
  personalFunding:Object.freeze({...funding,splitId:personalFunding.splitId,originId:personalFunding.originId,ownerId:personalFunding.ownerId,accountId:personalFunding.accountId})});
}
export function parseOwnerMixedFeeOutcome(value:unknown,businessId:string,operation:MoneyAccountFeeOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 operation=parseMoneyAccountFeeOperation(operation);require(customerUuid(businessId)&&customerUuid(reviewEpoch));
 if(exact(value,['state','receipt'])&&value.state==='committed')return Object.freeze({state:'committed' as const,receipt:parseOwnerMixedFeeReceipt(value.receipt,businessId,operation)});
 const result=parseMoneyAccountFeeOutcome(value,businessId,operation,reviewEpoch,mode);require(result.state!=='committed');return result;
}

// A valid receipt is not necessarily the receipt for this reviewed save. Use
// parsed canonical fields so key order and range order cannot obscure a change.
export function ownerMixedFeeReceiptMatchesSave(receipt:ReturnType<typeof parseOwnerMixedFeeReceipt>,save:ReturnType<typeof parseOwnerMixedFeeSave>){
 const b=save.body,p=receipt.personalFunding;
 return receipt.operationId===save.operation.operationId&&receipt.feeId===save.operation.feeId&&receipt.componentId===save.operation.componentId
  &&receipt.actualOn===b.actualOn&&receipt.channelId===b.channelId&&receipt.channelVersion===b.channelVersion&&receipt.cents===b.cents&&receipt.reason===b.reason
  &&JSON.stringify(receipt.economicFee)===JSON.stringify(b.economicFee)&&JSON.stringify(receipt.feeEvidence)===JSON.stringify(b.feeEvidence)
  &&JSON.stringify(receipt.custody.selectedSlices)===JSON.stringify(b.selectedSlices)
  &&JSON.stringify({kind:p.kind,cents:p.cents,mappingId:p.mappingId,confirmed:p.confirmed,evidence:p.evidence,reason:p.reason})===JSON.stringify(b.personalFunding);
}
