import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseMoneyAccountFeeOperation,parseMoneyAccountFeeOutcome} from './money-account-fee-command-contract.ts';
import {parseOwnerCustodyFeeOutcome} from './owner-custody-fee-contract.ts';
import {parseOwnerMixedFeeOutcome} from './owner-mixed-fee-contract.ts';
export type FeeOriginalKind='dedicated'|'custody'|'mixed';
export function feeOriginalKind(value:unknown):asserts value is FeeOriginalKind{if(value!=='dedicated'&&value!=='custody'&&value!=='mixed')throw Error('FEE_ORIGINAL_CURRENT_REVIEW_REQUIRED');}
export function parseFeeOriginalCurrent(value:unknown,businessId:string,kind:FeeOriginalKind,input:unknown){
 feeOriginalKind(kind);const operation=parseMoneyAccountFeeOperation(input);
 if(!customerUuid(businessId)||!exact(value,['schemaVersion','purpose','businessId','fundingMode','operationId','originalEpoch','feeId','componentId','reviewEpoch','outcome'])||value.schemaVersion!==1||value.purpose!=='fee.original.read'||value.businessId!==businessId||value.fundingMode!==kind||value.operationId!==operation.operationId||value.originalEpoch!==operation.recoveryEpoch||value.feeId!==operation.feeId||value.componentId!==operation.componentId||!customerUuid(value.reviewEpoch))throw Error('FEE_ORIGINAL_CURRENT_REVIEW_REQUIRED');
 const outcome=(kind==='dedicated'?parseMoneyAccountFeeOutcome:kind==='custody'?parseOwnerCustodyFeeOutcome:parseOwnerMixedFeeOutcome)(value.outcome,businessId,operation,value.reviewEpoch,'lookup');
 return Object.freeze({schemaVersion:1 as const,purpose:'fee.original.read' as const,businessId,fundingMode:kind,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,feeId:operation.feeId,componentId:operation.componentId,reviewEpoch:value.reviewEpoch,outcome});
}
