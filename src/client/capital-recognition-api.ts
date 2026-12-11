import {customerUuid} from '../customer/customer-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import {parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from '../bookkeeping/capital-recognition-contract';
import {parseCapitalRecognitionReference,parseCapitalRecognitionReferenceOutcome} from '../bookkeeping/capital-recognition-reference';
import {parseCapitalRecognitionReviewSource} from './capital-recognition-entry';
import type {FinanceAccountContext} from './finance-accounts';
type Post=(route:string,body:object,signal:AbortSignal,binding?:string)=>Promise<{status:number;value:unknown}>;
function require(value:unknown):asserts value{if(!value)throw Error('CAPITAL_RECOGNITION_WORKSPACE_REQUIRED');}
export function createManualCapitalRecognitionApi(post:Post){
 function enabled(context:FinanceAccountContext){require(context.unclassifiedOutflows174&&context.unclassifiedResolutionReferences176&&context.unclassifiedResolutionSources176&&customerUuid(context.businessId));}
 return{
  async manualCapitalRecognitionSource(context:FinanceAccountContext,originId:string,signal:AbortSignal){
   enabled(context);require(context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&customerUuid(originId));const {status,value}=await post('unclassified-resolution-source',{reviewEpoch:context.recoveryEpoch,family:'capital_recognition',targetId:originId},signal,context.binding);require(status===200);return parseCapitalRecognitionReviewSource(value,context.businessId,context.recoveryEpoch,originId);
  },
  async saveManualCapitalRecognition(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
   enabled(context);require(context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseCapitalRecognitionRequest(input,context.businessId);require(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('unclassified-capital-recognition-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);require(status===200||status===409);const result=parseCapitalRecognitionOutcome(value,save);if(result.state==='committed')require(JSON.stringify(result.receipt.body)===JSON.stringify(save));return result;
  },
  async recoverManualCapitalRecognition(context:FinanceAccountContext,input:unknown,signal:AbortSignal,reason?:string){
   enabled(context);const original=parseCapitalRecognitionReference(input,context.businessId),reviewEpoch=context.recoveryEpoch??original.reference.recoveryEpoch;require(reason===undefined||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const {status,value}=await post(reason===undefined?'unclassified-capital-recognition-reference-lookup':'unclassified-capital-recognition-reference-retire',{reviewEpoch,original,...(reason===undefined?{}:{reason})},signal,context.binding);require(status===200||status===409);const result=parseCapitalRecognitionReferenceOutcome(value,original,reviewEpoch);if(reason!==undefined&&result.state==='retired')require(result.retirement.reason===reason&&result.retirement.recoveryEpoch===reviewEpoch);return result;
  }
 };
}
