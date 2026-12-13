import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {requireClearing as check,parseClearingInput} from './clearing-contract.ts';
import {parseUnclassifiedMoneyRequest} from './unclassified-money-contract.ts';
import {parseUnclassifiedInflowOperation} from './unclassified-inflow-contract.ts';
import {parseUnclassifiedInflowReturnRequest} from './unclassified-inflow-return-contract.ts';

type Reference={operationId:string;recoveryEpoch:string};
type DepositReference=Reference&{itemId:string;fundingOriginId:string};
export type ClearingAttempt=Readonly<{businessId:string} & (
  | {kind:'decision';reference:Reference&{id:string}}
  | {kind:'deposit';reference:DepositReference}
  | {kind:'bank';reference:DepositReference&{returnId:string;moneyMovementId:string}}
)>;
export type ClearingIntent=ClearingAttempt['kind'];
export type ClearingOutcome=Readonly<{
  state:'committed'|'conflict'|'absent'|'review_required'|'retired';
  operationId:string;eventId:string|null;
}>;

export function parseClearingAttempt(raw:unknown):ClearingAttempt {
  check(exact(raw,['businessId','kind','reference'])&&customerUuid(raw.businessId));
  const ref=raw.reference;
  if(raw.kind==='decision'){
    check(exact(ref,['id','operationId','recoveryEpoch'])&&Object.values(ref).every(customerUuid)&&new Set(Object.values(ref)).size===3);
  }else if(raw.kind==='deposit'){
    parseUnclassifiedInflowOperation(ref);
  }else{
    check(raw.kind==='bank'&&exact(ref,['operationId','recoveryEpoch','itemId','fundingOriginId','returnId','moneyMovementId'])
      &&Object.values(ref).every(customerUuid)&&new Set(Object.values(ref)).size===6);
  }
  Object.freeze(ref);
  return Object.freeze(raw) as ClearingAttempt;
}

// References are the only information retained across navigation or a lost
// response. A decision is bound to the exact reviewed source and user input.
export function parseClearingSubmission(kind:ClearingIntent,payload:unknown,businessId:string,actor:string,epoch:string) {
  check(customerUuid(actor)&&customerUuid(epoch)&&customerUuid(businessId));
  if(kind==='deposit'){
    const body=parseUnclassifiedMoneyRequest(payload,businessId,actor);
    check(body.kind==='inflow'&&body.reference.recoveryEpoch===epoch);
    const reference=parseUnclassifiedInflowOperation(body.reference);
    return {kind,body,attempt:parseClearingAttempt({kind,businessId,reference})} as const;
  }
  if(kind==='bank'){
    const body=parseUnclassifiedInflowReturnRequest(payload,businessId,actor);
    check(body.reference.recoveryEpoch===epoch);
    const reference={...body.reference,itemId:body.itemId,fundingOriginId:body.fundingOriginId};
    return {kind,body,attempt:parseClearingAttempt({kind,businessId,reference})} as const;
  }
  check(kind==='decision'&&exact(payload,['id','operationId','input','reviewSha256'])&&
    typeof payload.reviewSha256==='string'&&/^[a-f0-9]{64}$/.test(payload.reviewSha256));
  const reference={id:payload.id,operationId:payload.operationId,recoveryEpoch:epoch};
  const attempt=parseClearingAttempt({kind,businessId,reference});
  const input=parseClearingInput(payload.input);
  check(input.cause!=='owner_contribution'||input.targetId===actor);
  return {kind,attempt,body:Object.freeze({id:payload.id as string,operationId:payload.operationId as string,
    input,reviewSha256:payload.reviewSha256})} as const;
}
export type ClearingSubmission=ReturnType<typeof parseClearingSubmission>;

export function parseClearingOutcome(raw:unknown,attempt:ClearingAttempt):ClearingOutcome {
  check(exact(raw,['state','operationId','eventId'])&&raw.operationId===attempt.reference.operationId&&
    (raw.state==='committed'?customerUuid(raw.eventId):
      (raw.state==='conflict'||raw.state==='retired'||raw.state==='absent'||raw.state==='review_required')&&raw.eventId===null));
  return Object.freeze(raw) as ClearingOutcome;
}
