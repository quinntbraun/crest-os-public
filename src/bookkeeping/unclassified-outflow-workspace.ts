import {recoverCapitalRecognitionReference,retireCapitalRecognitionReference} from './capital-recognition-reference-command.ts';
import {readUnclassifiedResolutionSource} from './unclassified-resolution-source.ts';
import 'server-only';
import {customerUuid,customerDate,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {reviewUnclassifiedMoney} from './unclassified-money-source.ts';
import {parseUnclassifiedMoneyRequest,parseUnclassifiedOutflowOperation} from './unclassified-money-contract.ts';
import {saveUnclassifiedOutflow,recoverUnclassifiedOutflow} from './unclassified-outflow-command.ts';
import {parseUnclassifiedDistributionRequest} from './unclassified-distribution-contract.ts';
import {parseUnclassifiedExpenseRequest} from './unclassified-expense-contract.ts';
import {parseUnclassifiedCapitalRequest} from './unclassified-capital-contract.ts';
import {parseUnclassifiedBankReturnRequest} from './unclassified-bank-return-contract.ts';
import {parseUnclassifiedPayableRequest} from './unclassified-payable-contract.ts';
import {parseUnclassifiedTransferRequest} from './unclassified-transfer-contract.ts';
import {saveUnclassifiedOwnerDistribution} from './unclassified-distribution-command.ts';
import {saveUnclassifiedExpense} from './unclassified-expense-command.ts';
import {saveUnclassifiedCapital} from './unclassified-capital-command.ts';
import {saveUnclassifiedBankReturn} from './unclassified-bank-return-command.ts';
import {saveUnclassifiedPayable} from './unclassified-payable-command.ts';
import {saveUnclassifiedTransfer} from './unclassified-transfer-command.ts';
import {readUnclassifiedTransferHistory} from './unclassified-transfer-history.ts';
import {readUnclassifiedTransferCapacity} from './unclassified-transfer-source.ts';
import {reviewUnclassifiedResolutionAttempt} from './unclassified-resolution-retirement.ts';
import type {ResolutionFamily} from './unclassified-resolution-retirement.ts';
import {parseCapitalRecognitionRequest} from './capital-recognition-contract.ts';
import {saveCapitalRecognition,recoverCapitalRecognition} from './capital-recognition-command.ts';
import {recoverUnclassifiedResolutionReference,retireUnclassifiedResolutionReference} from './unclassified-resolution-reference-command.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseUnclassifiedResolutionReference} from './unclassified-resolution-reference.ts';

export {unclassifiedOutflowRefusals} from './unclassified-workspace-refusals.ts';

export const unclassifiedOutflowRouteFields={
 'unclassified-resolution-source':['reviewEpoch','family','targetId'],
 'unclassified-outflow-directory':['afterItem'],
 'unclassified-outflow-review':['reviewEpoch','request'],
 'unclassified-outflow-save':['reviewEpoch','save'],
 'unclassified-outflow-lookup':['reviewEpoch','reference'],
 'unclassified-outflow-retire':['reviewEpoch','reference','reason'],
 'unclassified-resolution-history':['reviewEpoch','itemId'],
 'unclassified-resolution-reference-lookup':['reviewEpoch','original'],
 'unclassified-resolution-reference-retire':['reviewEpoch','original','reason'],
 'unclassified-resolution-reference-period':['reviewEpoch','itemId','effectiveOn'],
 'unclassified-resolution-save':['reviewEpoch','family','save'],
 'unclassified-resolution-lookup':['reviewEpoch','family','save'],
 'unclassified-resolution-retire':['reviewEpoch','family','save','reason'],
 'unclassified-transfer-capacity':['reviewEpoch','transferId'],
 'unclassified-capital-recognition-reference-lookup':['reviewEpoch','original'],
 'unclassified-capital-recognition-reference-retire':['reviewEpoch','original','reason'],
 'unclassified-capital-recognition-save':['reviewEpoch','save'],
 'unclassified-capital-recognition-lookup':['reviewEpoch','save']
} as const;
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
type Route=keyof typeof unclassifiedOutflowRouteFields;
const families={
 distribution:{parse:parseUnclassifiedDistributionRequest,save:saveUnclassifiedOwnerDistribution},
 expense:{parse:parseUnclassifiedExpenseRequest,save:saveUnclassifiedExpense},
 capital:{parse:parseUnclassifiedCapitalRequest,save:saveUnclassifiedCapital},
 bank_return:{parse:parseUnclassifiedBankReturnRequest,save:saveUnclassifiedBankReturn},
 payable:{parse:parseUnclassifiedPayableRequest,save:saveUnclassifiedPayable},
 transfer:{parse:parseUnclassifiedTransferRequest,save:saveUnclassifiedTransfer}
} as const;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_WORKSPACE_REVIEW_REQUIRED');}

// The authenticated HTTP boundary owns fresh context, capability checks,
// transaction/COMMIT acknowledgement and unknown-outcome handling.
export async function dispatchUnclassifiedOutflow(route:string,query:Query,args:unknown[],business:string,epoch:string,input:unknown,markSubmitted:()=>void){
 require(Object.hasOwn(unclassifiedOutflowRouteFields,route)&&customerUuid(business)&&customerUuid(epoch)&&args.length===8&&args[7]===business&&customerUuid(args[2])&&typeof markSubmitted==='function');
 const actor=args[2];args=[...args];const serialized=JSON.stringify(input);require(typeof serialized==='string'&&Buffer.byteLength(serialized)<=131072);
 input=JSON.parse(serialized);const selected=route as Route;require(exact(input,unclassifiedOutflowRouteFields[selected])&&input.reviewEpoch===epoch);
 if(selected==='unclassified-resolution-source'){require((input.family==='payable'||input.family==='capital_recognition'||input.family==='classification')&&customerUuid(input.targetId));return readUnclassifiedResolutionSource(query,args,business,epoch,input.family,input.targetId);}
 if(selected==='unclassified-outflow-review'){
  require(input.request&&typeof input.request==='object'&&!Array.isArray(input.request)&&'kind' in input.request&&input.request.kind==='outflow');
  const review=await reviewUnclassifiedMoney(query,args,business,epoch,input.request);
  const request=parseUnclassifiedMoneyRequest({...input.request,sourceSha256:review.sourceSha256},business,actor);
  return Object.freeze({request,review});
 }
 if(selected==='unclassified-outflow-save'){
  const save=parseUnclassifiedMoneyRequest(input.save,business,actor);require(save.kind==='outflow'&&save.reference.recoveryEpoch===epoch);
  markSubmitted();return saveUnclassifiedOutflow(query,args,business,epoch,save);
 }
 if(selected==='unclassified-outflow-lookup'||selected==='unclassified-outflow-retire'){
  const reference=parseUnclassifiedOutflowOperation(input.reference);
  if(selected==='unclassified-outflow-retire'){require(financeAccountReviewReason(input.reason));markSubmitted();return recoverUnclassifiedOutflow(query,args,business,epoch,reference,input.reason);}
  return recoverUnclassifiedOutflow(query,args,business,epoch,reference);
 }
 if(selected==='unclassified-resolution-reference-lookup')return recoverUnclassifiedResolutionReference(query,args,business,epoch,input.original);
 if(selected==='unclassified-resolution-reference-period'){
  require(customerUuid(input.itemId)&&customerDate(input.effectiveOn));
  const result=await query('SELECT crest_commands.read_unclassified_resolution_period($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::date) AS result',[...args,epoch,input.itemId,input.effectiveOn]);
  require(exact(result,['schemaVersion','businessId','itemId','effectiveOn','periodId','expectedGeneration'])&&result.schemaVersion===1&&result.businessId===business&&result.itemId===input.itemId&&result.effectiveOn===input.effectiveOn&&customerUuid(result.periodId)&&isFinanceCents(result.expectedGeneration)&&BigInt(result.expectedGeneration)%2n===0n);
  return Object.freeze({schemaVersion:1 as const,businessId:business,itemId:result.itemId as string,effectiveOn:result.effectiveOn as string,periodId:result.periodId,expectedGeneration:result.expectedGeneration});
 }
 if(selected==='unclassified-resolution-reference-retire'){
  require(financeAccountReviewReason(input.reason));const original=parseUnclassifiedResolutionReference(input.original,business);markSubmitted();return retireUnclassifiedResolutionReference(query,args,business,epoch,original,input.reason);
 }
 if(selected==='unclassified-resolution-history'){require(customerUuid(input.itemId));return readUnclassifiedTransferHistory(query,args,business,epoch,input.itemId);}
 if(selected==='unclassified-transfer-capacity'){require(customerUuid(input.transferId));return readUnclassifiedTransferCapacity(query,args,business,epoch,input.transferId);}
 if(selected==='unclassified-capital-recognition-reference-lookup')return recoverCapitalRecognitionReference(query,args,business,epoch,input.original);
 if(selected==='unclassified-capital-recognition-reference-retire'){require(financeAccountReviewReason(input.reason));markSubmitted();return retireCapitalRecognitionReference(query,args,business,epoch,input.original,input.reason);}
 if(selected==='unclassified-capital-recognition-save'||selected==='unclassified-capital-recognition-lookup'){
  const save=parseCapitalRecognitionRequest(input.save,business);
  if(selected==='unclassified-capital-recognition-save'){require(save.reference.recoveryEpoch===epoch);markSubmitted();return saveCapitalRecognition(query,args,business,epoch,save);}
  return recoverCapitalRecognition(query,args,business,epoch,save);
 }
 require(typeof input.family==='string'&&Object.hasOwn(families,input.family));
 const family=input.family as ResolutionFamily,save=families[family].parse(input.save,business);
 if(selected==='unclassified-resolution-save'){
  require(save.reference.recoveryEpoch===epoch);markSubmitted();return families[family].save(query,args,business,epoch,save);
 }
 if(selected==='unclassified-resolution-retire'){
  require(financeAccountReviewReason(input.reason));markSubmitted();return reviewUnclassifiedResolutionAttempt(query,args,business,epoch,family,save,input.reason);
 }
 require(selected==='unclassified-resolution-lookup');return reviewUnclassifiedResolutionAttempt(query,args,business,epoch,family,save);
}
