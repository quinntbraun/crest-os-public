import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseUnclassifiedMoneyRequest,parseUnclassifiedOutflowOperation,parseUnclassifiedOutflowOutcome} from '../bookkeeping/unclassified-money-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import type {FinanceAccountContext} from './finance-accounts';
import {parseUnclassifiedOutflowDirectory} from '../bookkeeping/unclassified-outflow-directory-contract';
import {parseUnclassifiedOutflowHistory} from './unclassified-outflow-history';
type Post=(route:string,body:object,signal:AbortSignal,binding?:string)=>Promise<{status:number;value:unknown}>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_WORKSPACE_REVIEW_REQUIRED');}
export function createUnclassifiedOutflowApi(post:Post){
 function enabled(context:FinanceAccountContext){require(context.unclassifiedOutflows174&&customerUuid(context.businessId));}
 return {
  async unclassifiedOutflowDirectory(context:FinanceAccountContext,actor:string,after:string|null,signal:AbortSignal){
   enabled(context);require(customerUuid(actor)&&(after===null||customerUuid(after)));
   const {status,value}=await post('unclassified-outflow-directory',{afterItem:after},signal,context.binding);require(status===200);
   return parseUnclassifiedOutflowDirectory(value,context.businessId,actor,after);
  },
  async unclassifiedOutflowHistory(context:FinanceAccountContext,original:ReturnType<typeof parseUnclassifiedMoneyRequest>,signal:AbortSignal){
   enabled(context);require(original.businessId===context.businessId&&customerUuid(context.recoveryEpoch));
   const {status,value}=await post('unclassified-resolution-history',{reviewEpoch:context.recoveryEpoch,itemId:original.reference.itemId},signal,context.binding);require(status===200);
   return parseUnclassifiedOutflowHistory(value,original);
  },
  async unclassifiedOutflowOptions(context:FinanceAccountContext,signal:AbortSignal){
   enabled(context);const {status,value}=await post('unclassified-outflow-options',{},signal,context.binding);
   require(status===200&&exact(value,['businessId','ownerActorId','recoveryEpoch','writeState'])&&value.businessId===context.businessId&&customerUuid(value.ownerActorId)&&((value.writeState==='ready'&&customerUuid(value.recoveryEpoch))||(value.writeState==='paused'&&value.recoveryEpoch===null)));
   return Object.freeze({businessId:value.businessId,ownerActorId:value.ownerActorId,recoveryEpoch:value.recoveryEpoch as string|null,writeState:value.writeState as 'ready'|'paused'});
  },
  async reviewUnclassifiedOutflow(context:FinanceAccountContext,actor:string,draft:Record<string,unknown>,signal:AbortSignal){
   enabled(context);require(customerUuid(actor)&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&!Object.hasOwn(draft,'sourceSha256'));
   const sealed=JSON.parse(JSON.stringify(draft)) as Record<string,unknown>;
   const {status,value}=await post('unclassified-outflow-review',{reviewEpoch:context.recoveryEpoch,request:sealed},signal,context.binding);
   require(status===200&&exact(value,['request','review']));const request=parseUnclassifiedMoneyRequest(value.request,context.businessId,actor);
   const expected=parseUnclassifiedMoneyRequest({...sealed,sourceSha256:request.sourceSha256},context.businessId,actor);
   require(request.kind==='outflow'&&request.reference.recoveryEpoch===context.recoveryEpoch&&JSON.stringify(request)===JSON.stringify(expected));
   const review=value.review;require(review&&typeof review==='object'&&!Array.isArray(review)&&'sourceSha256' in review&&review.sourceSha256===request.sourceSha256&&'postingAuthorized' in review&&review.postingAuthorized===false&&'classificationResolved' in review&&review.classificationResolved===false);
   return request;
  },
  async saveUnclassifiedOutflow(context:FinanceAccountContext,actor:string,input:unknown,signal:AbortSignal){
   enabled(context);const save=parseUnclassifiedMoneyRequest(input,context.businessId,actor);require(save.kind==='outflow'&&context.writeState==='ready'&&save.reference.recoveryEpoch===context.recoveryEpoch);
   const {status,value}=await post('unclassified-outflow-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);require(status===200||status===409);
   const result=parseUnclassifiedOutflowOutcome(value,context.businessId,actor,save.reference,save.reference.recoveryEpoch,'save');
   if(result.state==='committed')require(JSON.stringify(result.receipt.body)===JSON.stringify(save));return result;
  },
  async recoverUnclassifiedOutflow(context:FinanceAccountContext,actor:string,input:unknown,signal:AbortSignal,reason?:string){
   enabled(context);const reference=parseUnclassifiedOutflowOperation(input),reviewEpoch=context.recoveryEpoch??reference.recoveryEpoch;require(reason===undefined||financeAccountReviewReason(reason));
   const {status,value}=await post(reason===undefined?'unclassified-outflow-lookup':'unclassified-outflow-retire',{reviewEpoch,reference,...(reason===undefined?{}:{reason})},signal,context.binding);require(status===200||status===409);
   return parseUnclassifiedOutflowOutcome(value,context.businessId,actor,reference,reviewEpoch,reason===undefined?'lookup':'retire');
  }
 };
}
