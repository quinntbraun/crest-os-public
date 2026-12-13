import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {
  parseClearingInput,parseClearingPage,parseClearingPreview,parseClearingQuery,requireClearing as check,
  type ClearingSection,type ClearingQuery,
} from '../bookkeeping/clearing-contract';
import {
  parseClearingAttempt,parseClearingOutcome,parseClearingSubmission,
  type ClearingAttempt,type ClearingSubmission,
} from '../bookkeeping/clearing-attempt';
import {unclassifiedOutflowRefusals} from '../bookkeeping/unclassified-workspace-refusals';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import {postgresJsonb} from '../bookkeeping/postgres-jsonb';
import type {FinanceAccountContext} from './finance-accounts';

type Post=(route:string,body:object,signal:AbortSignal,binding?:string)=>Promise<{status:number;value:unknown}>;
export class ClearingRefusal extends Error {}

function scope(context:FinanceAccountContext) {
  check(context.clearing&&context.writeState==='ready'&&customerUuid(context.businessId)&&customerUuid(context.recoveryEpoch));
  return {business:context.businessId,epoch:context.recoveryEpoch};
}
export function createClearingApi(post:Post) {
  async function request(context:FinanceAccountContext,signal:AbortSignal,action:'read'|'save'|'retire',intent:string,payload:object) {
    const {epoch}=scope(context);
    const {status,value}=await post('unclassified-incoming-'+action,{reviewEpoch:epoch,intent,payload},signal,context.binding);
    check(!signal.aborted);
    // Only explicit refusals after an acknowledged rollback are safe to treat
    // as a failed post. Timeouts or unrecognized bodies must keep the attempt.
    if(status===409&&exact(value,['error'])&&typeof value.error==='string'
      &&(value.error==='ACCOUNTING_OPEN_PERIOD_REQUIRED'||unclassifiedOutflowRefusals.some(marker=>marker===value.error)))
      throw new ClearingRefusal(value.error);
    check(status===200||status===409&&exact(value,['state','operationId','eventId'])&&value.state==='conflict');
    return value;
  }
  return {
    async clearingPage<S extends ClearingSection>(context:FinanceAccountContext,input:ClearingQuery&{section:S},signal:AbortSignal) {
      const {business,epoch}=scope(context);
      const page=parseClearingQuery(input);
      return parseClearingPage(await request(context,signal,'read','list',page),business,epoch,input);
    },
    async reviewClearing(context:FinanceAccountContext,actor:string,value:unknown,signal:AbortSignal) {
      const {business,epoch}=scope(context);
      const input=parseClearingInput(value);
      check(customerUuid(actor));
      const raw=await request(context,signal,'read','decision',input);
      return parseClearingPreview(raw,business,actor,epoch,input);
    },
    async reviewBankMovement(context:FinanceAccountContext,actor:string,kind:'deposit'|'bank',draft:object,signal:AbortSignal) {
      const {business,epoch}=scope(context);
      const json=JSON.stringify(draft);
      check(json.length<=131072&&customerUuid(actor));
      const input=JSON.parse(json);
      const raw=await request(context,signal,'read',kind,input);
      const submission=parseClearingSubmission(kind,raw,business,actor,epoch);
      check(submission.kind===kind);
      // Sources come from the server. The customer's selections and all
      // owner evidence must be identical to the original draft.
      const entered:Record<string,unknown>={...submission.body};
      delete entered.sourceSha256;
      if(kind==='bank'){
        delete entered.rangeSelectionSha256;
        delete entered.expectedRevision;
      }
      check(postgresJsonb(entered)===postgresJsonb(input));
      return submission;
    },
    async saveClearing(context:FinanceAccountContext,actor:string,proposed:ClearingSubmission,signal:AbortSignal) {
      const {business,epoch}=scope(context);
      const {body,attempt,kind}=parseClearingSubmission(proposed.kind,proposed.body,business,actor,epoch);
      check(postgresJsonb(attempt)===postgresJsonb(parseClearingAttempt(proposed.attempt)));
      return parseClearingOutcome(await request(context,signal,'save',kind,body),attempt);
    },
    async recoverClearing(context:FinanceAccountContext,reference:ClearingAttempt,signal:AbortSignal,reason?:string) {
      const {business}=scope(context);
      const attempt=parseClearingAttempt(reference);
      check(attempt.businessId===business&&(reason===undefined||financeAccountReviewReason(reason)));
      const payload=reason===undefined?{attempt}:{attempt,reason};
      const value=await request(context,signal,reason===undefined?'read':'retire','recover',payload);
      return parseClearingOutcome(value,attempt);
    },
  };
}
