import 'server-only';
import {createHash} from 'node:crypto';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseClearingAttempt,parseClearingOutcome,parseClearingSubmission,type ClearingAttempt} from './clearing-attempt.ts';
import {
  clearingLabels,parseClearingInput,parseClearingPage,parseClearingPreview,parseClearingQuery,
  requireClearing as check,type ClearingInput,
} from './clearing-contract.ts';
import {saveUnclassifiedInflow,recoverUnclassifiedInflow} from './unclassified-inflow-command.ts';
import {reviewUnclassifiedMoney} from './unclassified-money-source.ts';
import {readUnclassifiedInflowReturnPreparation} from './unclassified-inflow-return-source.ts';
import {saveUnclassifiedInflowReturn} from './unclassified-inflow-return-command.ts';
import {reviewUnclassifiedInflowReturnAttempt,retireUnclassifiedInflowReturnAttempt} from './unclassified-inflow-return-attempt.ts';

const fields=['reviewEpoch','intent','payload'] as const;
export const clearingRouteFields={
  'unclassified-incoming-read':fields,
  'unclassified-incoming-save':fields,
  'unclassified-incoming-retire':fields,
} as const;
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
type Scope={query:Query;args:unknown[];business:string;actor:string;epoch:string};
const digest=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
const readSql='SELECT crest_commands.read_clearing177($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::jsonb) AS result';
const writeSql='SELECT crest_commands.save_clearing177($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::uuid,$11::jsonb) AS result';
const read=(s:Scope,request:object)=>s.query(readSql,[...s.args,s.epoch,JSON.stringify(request)]);
const write=(s:Scope,operationId:string,body:object)=>s.query(writeSql,[...s.args,s.epoch,operationId,
  JSON.stringify({...body,schemaVersion:1,businessId:s.business,approvedBy:s.actor})]);

async function previewDecision(s:Scope,input:ClearingInput) {
  const raw=await read(s,{section:'preview',input});
  return verifyClearingReview(raw,input,s.business,s.actor,s.epoch);
}

export function verifyClearingReview(raw:unknown,input:ClearingInput,business:string,actor:string,epoch:string) {
  check(exact(raw,['schemaVersion','businessId','actorId','recoveryEpoch','businessOn','timeZone','periodId',
    'generation','inputSha256','itemRevision','historySha256','actualOn','fundingOriginId','sourceLabel',
    'unresolvedCents','remainingCents','originalSourceSha256','targetSha256','targetLabel','capacityCents',
    'ranges','lotRanges','holding','target','sha256']));
  const {sha256,...source}=raw;
  check(raw.schemaVersion===1&&digest(source)===sha256&&digest(input)===raw.inputSha256
    &&customerUuid(raw.periodId)&&isFinanceCents(raw.generation)&&BigInt(raw.generation)%2n===0n
    &&(input.kind==='inflow'?customerUuid(raw.fundingOriginId):raw.fundingOriginId===null));
  // Return only the two account versions and reviewed balances. Full source
  // ranges, authority and intermediate hashes stay inside the server boundary.
  return parseClearingPreview({
    sha256,businessId:raw.businessId,actorId:raw.actorId,recoveryEpoch:raw.recoveryEpoch,businessOn:raw.businessOn,
    actualOn:raw.actualOn,sourceLabel:raw.sourceLabel,targetLabel:raw.targetLabel,unresolvedCents:raw.unresolvedCents,
    remainingCents:raw.remainingCents,capacityCents:raw.capacityCents,holding:raw.holding,target:raw.target,
  },business,actor,epoch,input);
}

async function previewMovement(s:Scope,intent:'bank'|'deposit',payload:unknown) {
  check(payload&&typeof payload==='object'&&!Array.isArray(payload)&&!Object.hasOwn(payload,'sourceSha256'));
  if(intent==='deposit'){
    check('kind' in payload&&payload.kind==='inflow');
    const plan=await reviewUnclassifiedMoney(s.query,s.args,s.business,s.epoch,payload);
    return parseClearingSubmission(intent,{...payload,sourceSha256:plan.sourceSha256},s.business,s.actor,s.epoch).body;
  }
  check(!Object.hasOwn(payload,'expectedRevision')&&!Object.hasOwn(payload,'rangeSelectionSha256')
    &&'channel' in payload&&exact(payload.channel,['channelId','version']));
  const {itemId,fundingOriginId,effectiveOn,action,cents,reversesId,originalSourceSha256}=payload as Record<string,unknown>;
  const raw=await readUnclassifiedInflowReturnPreparation(s.query,s.args,s.business,s.epoch,
    {itemId,fundingOriginId,channelId:payload.channel.channelId,effectiveOn,action,cents,reversesId});
  check(exact(raw.selection,['cents','ranges','sha256'])&&raw.banking&&typeof raw.banking==='object'
    &&'channel' in raw.banking&&exact(raw.banking.channel,['versionId','effectiveUntil','channel']));
  const current=raw.banking.channel.channel;
  check(current&&typeof current==='object'&&'version' in current&&current.version===payload.channel.version);
  check(raw.parent===null?originalSourceSha256===null:
    exact(raw.parent,['returnId','effectiveOn','sourceSha256'])&&originalSourceSha256===raw.parent.sourceSha256);
  const body={...payload,expectedRevision:raw.revision,sourceSha256:raw.sourceSha256,rangeSelectionSha256:raw.selection.sha256};
  return parseClearingSubmission(intent,body,s.business,s.actor,s.epoch).body;
}

type DecisionAttempt=Extract<ClearingAttempt,{kind:'decision'}>;
type Result={state:string;receipt?:{eventId?:string}|object};
function decisionResult(raw:unknown,s:Scope,attempt:DecisionAttempt,mode:'lookup'|'retire'|'save',input?:ClearingInput):Result {
  const ref=attempt.reference;
  if(exact(raw,['state','reason'])&&raw.state==='conflict'&&raw.reason==='operation')return {state:'conflict'};
  if(mode==='lookup'&&exact(raw,['state'])){
    check(raw.state===(s.epoch===ref.recoveryEpoch?'absent':'restored'));
    return {state:raw.state==='absent'?'absent':'review_required'};
  }
  check(exact(raw,['state','receipt'])&&raw.state==='committed');
  const r=raw.receipt;
  const keys=['schemaVersion','state','businessId','actorId','operationId','id','recoveryEpoch'];
  const retired=!!r&&typeof r==='object'&&'reviewEpoch' in r;
  check(exact(r,retired?[...keys,'reviewEpoch']:[...keys,'eventId','kind','action','cause','itemId','targetId',
    'reversesId','cents','effectiveOn','remainingCents','sourceSha256']));
  check(r.schemaVersion===1&&r.businessId===s.business&&r.actorId===s.actor&&r.operationId===ref.operationId
    &&r.id===ref.id&&r.recoveryEpoch===ref.recoveryEpoch);
  if(retired){
    check(mode!=='save'&&r.state==='retired'&&customerUuid(r.reviewEpoch));
    return {state:'retired'};
  }
  check(r.state==='posted'&&customerUuid(r.eventId)&&customerDate(r.effectiveOn)&&isFinanceCents(r.cents)&&r.cents!=='0'
    &&typeof r.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(r.sourceSha256)
    &&(r.kind==='claim'?r.itemId===null&&r.remainingCents===null:
      (r.kind==='inflow'||r.kind==='outflow')&&customerUuid(r.itemId)&&isFinanceCents(r.remainingCents))
    &&(r.action==='classify'?r.reversesId===null:r.action==='reverse'&&customerUuid(r.reversesId))
    &&typeof r.cause==='string'&&Object.hasOwn(clearingLabels,r.cause)
    &&(r.cause==='borrowing'||r.cause==='other_income'?r.targetId===null:customerUuid(r.targetId)));
  if(input){
    for(const key of ['kind','cause','action','itemId','targetId','reversesId','cents','effectiveOn'] as const)
      check(r[key]===input[key]);
  }
  return {state:'committed',receipt:{eventId:r.eventId}};
}

function outcome(result:Result,attempt:ClearingAttempt) {
  const {state,receipt}=result;
  const eventId=state==='committed'&&receipt&&'eventId' in receipt?receipt.eventId:null;
  return parseClearingOutcome({state,operationId:attempt.reference.operationId,eventId},attempt);
}

async function recover(s:Scope,attempt:ClearingAttempt,reason?:string):Promise<Result> {
  const {query,args,business,epoch}=s;
  check(attempt.businessId===business);
  if(attempt.kind==='deposit')return recoverUnclassifiedInflow(query,args,business,epoch,attempt.reference,reason);
  if(attempt.kind==='bank'){
    if(reason!==undefined)return retireUnclassifiedInflowReturnAttempt(query,args,business,epoch,attempt.reference,reason);
    const review=await reviewUnclassifiedInflowReturnAttempt(query,args,business,attempt.reference);
    check(review.reviewEpoch===epoch);
    return review.outcome;
  }
  const ref=attempt.reference;
  if(reason===undefined)return decisionResult(await read(s,{section:'lookup',...ref}),s,attempt,'lookup');
  const raw=await write(s,ref.operationId,{id:ref.id,mode:'retire',originalEpoch:ref.recoveryEpoch,reason});
  return decisionResult(raw,s,attempt,'retire');
}

export async function dispatchClearing(
  route:keyof typeof clearingRouteFields,query:Query,args:unknown[],business:string,epoch:string,
  request:unknown,markSubmitted:()=>void,
){
  check(customerUuid(business)&&customerUuid(epoch)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
  check(exact(request,fields)&&request.reviewEpoch===epoch);
  const {intent,payload}=request;
  const s={query,args:[...args],business,actor:args[2],epoch};
  const reading=route==='unclassified-incoming-read';
  if(intent==='recover'){
    check((reading||route==='unclassified-incoming-retire')&&exact(payload,reading?['attempt']:['attempt','reason']));
    const attempt=parseClearingAttempt(payload.attempt);
    check(attempt.businessId===business);
    if(reading)return outcome(await recover(s,attempt),attempt);
    check(financeAccountReviewReason(payload.reason));
    markSubmitted();
    return outcome(await recover(s,attempt,payload.reason),attempt);
  }
  if(intent==='list'){
    check(reading);
    const page=parseClearingQuery(payload);
    return parseClearingPage(await read(s,page),business,epoch,page);
  }
  check(intent==='bank'||intent==='deposit'||intent==='decision');
  if(reading)return intent==='decision'?previewDecision(s,parseClearingInput(payload)):previewMovement(s,intent,payload);
  check(route==='unclassified-incoming-save');
  const submission=parseClearingSubmission(intent,payload,business,s.actor,epoch);
  const {attempt}=submission;
  markSubmitted();
  if(submission.kind==='deposit')return outcome(await saveUnclassifiedInflow(query,s.args,business,epoch,submission.body),attempt);
  if(submission.kind==='bank')return outcome(await saveUnclassifiedInflowReturn(query,s.args,business,epoch,submission.body),attempt);
  check(attempt.kind==='decision');
  const {operationId,...body}=submission.body;
  const raw=await write(s,operationId,{...body,mode:'post'});
  return outcome(decisionResult(raw,s,attempt,'save',body.input),attempt);
}
