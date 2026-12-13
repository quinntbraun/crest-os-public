import {customerUuid} from '../../../../customer/customer-contract';
import { bookkeepingClient } from '../../../../client/owner-bookkeeping';
import type { FinanceAccountContext } from '../../../../client/finance-context';
import { moneyChannelClient } from '../../../../client/money-channels';
import {readDatedMoneyChannel} from '../../../../client/dated-money-channel';
import {parseClearingSubmission,type ClearingSubmission} from '../../../../bookkeeping/clearing-attempt';
import {
  clearingLabels,parseClearingInput,requireClearing as check,
  type ClearingCause,type ClearingHistory,type ClearingInput,type ClearingItem,type ClearingKind,type ClearingPreview,
} from '../../../../bookkeeping/clearing-contract';
import {financeAccountReviewReason} from '../../../../bookkeeping/finance-account-contract';
import {amount,dollars,value} from '../opening-worksheet-fields';

export type Session=Readonly<{context:FinanceAccountContext;actor:string}>;
export type Task=Readonly<{
  kind:ClearingKind;item:ClearingItem|null;original:ClearingHistory|null;
  cause:ClearingCause|'deposit'|'return';
}>;
export type Reviewed=Readonly<{submission:ClearingSubmission;entry:ClearingPreview|null;account:string|null}>;
export const sides={inflow:'Deposits',outflow:'Withdrawals',claim:'Supplier claims'} as const;
export const causes={
  inflow:['customer_payment','owner_contribution','borrowing','transfer_arrival','supplier_refund_claim',
    'supplier_refund_cost','other_income'],
  outflow:['debt_principal','tax_payable_settlement'],
  claim:['supplier_refund_cost'],
} as const;
export const title=({kind,cause,original}:Task)=>{
  if(cause==='deposit')return 'Record a deposit';
  if(cause==='return')return original?'Record a bank recredit':'Record a returned deposit';
  if(kind==='claim')return original?'Correct a claim':'Recognize a supplier claim';
  return original?'Correct '+clearingLabels[cause].toLowerCase():clearingLabels[cause];
};
export const targetNames:Partial<Record<ClearingCause,string>>={
  customer_payment:'Customer',transfer_arrival:'Transfer in transit',supplier_refund_claim:'Unpaid supplier claim',
  supplier_refund_cost:'Original cost',debt_principal:'Liability',tax_payable_settlement:'Tax jurisdiction',
};
export const needsTarget=(task:Task)=>!task.original&&task.cause!=='deposit'&&task.cause!=='return'&&!!targetNames[task.cause];
const whole=new Intl.NumberFormat('en-US');
export function money(cents:string) {
  const [units,fraction]=dollars(cents).split('.');
  return '$'+whole.format(BigInt(units!))+'.'+fraction;
}

export async function fingerprint(file:File) {
  if(file.size<1||file.size>12*1024*1024)throw Error('CLEARING_DOCUMENT_SIZE');
  const bytes=new Uint8Array(await file.arrayBuffer());
  try{
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),part=>part.toString(16).padStart(2,'0')).join('');
  }finally{bytes.fill(0);}
}

function detail(task:Task,data:FormData):ClearingInput['detail'] {
  if(task.original)return null;
  if(task.cause==='other_income'){
    const type=value(data,'income');
    check(type==='bank_interest'||type==='documented_non_service');
    return type;
  }
  if(task.cause==='borrowing')return {lender:value(data,'lender'),agreementReference:value(data,'agreement')};
  if(task.kind==='claim'){
    check(data.has('unconditional'));
    return {supplier:value(data,'supplier'),claimReference:value(data,'claim'),unconditional:true};
  }
  return null;
}

export async function prepare(session:Session,task:Task,data:FormData,signal:AbortSignal):Promise<Reviewed>{
  const {context,actor}=session;
  const {businessId,recoveryEpoch}=context;
  const {kind,item,original,cause}=task;
  const field=(name:string)=>value(data,name);
  const cents=amount(field('amount')),effectiveOn=field('on'),reason=field('reason');
  const reference=field('document');
  const file=data.get('proof');
  const sha256=file instanceof File&&file.size>0?await fingerprint(file):field('hash').toLowerCase();
  const evidence={reference,sha256};
  if(!financeAccountReviewReason(reference)||!/^[0-9a-f]{64}$/.test(sha256))throw Error('CLEARING_DOCUMENT_REQUIRED');
  check(!signal.aborted&&customerUuid(recoveryEpoch)&&BigInt(cents)>0n&&financeAccountReviewReason(reason));
  const uuid=()=>crypto.randomUUID();
  if(cause!=='return'&&cause!=='deposit'){
    const targetId=original?original.targetId:cause==='owner_contribution'?actor:field('target')||null;
    const input=parseClearingInput({
      kind,cause,action:original?'reverse':'classify',itemId:item?.id??null,targetId,
      reversesId:original?.id??null,cents,effectiveOn,detail:detail(task,data),evidence,reason,
    });
    const entry=await bookkeepingClient.reviewClearing(context,actor,input,signal);
    const body={id:uuid(),operationId:uuid(),input,reviewSha256:entry.sha256};
    const submission=parseClearingSubmission('decision',body,businessId,actor,recoveryEpoch);
    return {submission,entry,account:null};
  }
  const selected=field('channel');
  const dated=await readDatedMoneyChannel(selected,effectiveOn,
    before=>moneyChannelClient.moneyChannelHistory(context,selected,before,signal));
  if(!dated.active||dated.ownershipScope!=='dedicated_business'||(dated.kind!=='bank'&&dated.kind!=='wallet'))
    throw Error('CLEARING_ACCOUNT_REQUIRED');
  const rawReference=field('external');
  const returning=cause==='return'&&!original;
  const movement={
    schemaVersion:1,businessId,channel:{channelId:dated.channelId,version:dated.version},cents,
    externalEvidence:{envelopeId:uuid(),identity:{namespace:'statement_reference',id:rawReference},rawReference,
      confirmedOn:effectiveOn,signedCents:returning?'-'+cents:cents,providerStatus:'confirmed',evidence},
    approval:{actorId:actor,evidence},reason,
  };
  const operation={operationId:uuid(),recoveryEpoch};
  const draft=cause==='deposit'?{
    ...movement,reference:{...operation,itemId:uuid(),fundingOriginId:uuid()},kind:'inflow',actualOn:effectiveOn,
    resolutionTask:{taskId:uuid(),assignedActorId:actor,dueOn:field('due'),reason:field('followUp')},
  }:{
    ...movement,reference:{...operation,returnId:uuid(),moneyMovementId:uuid()},itemId:item?.id,
    fundingOriginId:item?.fundingOriginId,action:returning?'return':'bank_recredit',effectiveOn,
    reversesId:original?.id??null,originalSourceSha256:original?.sourceSha256??null,
    confirmation:{kind:returning?'mistaken_incoming':'linked_bank_recredit',confirmed:true,evidence},
  };
  const submission=await bookkeepingClient.reviewBankMovement(context,actor,cause==='deposit'?'deposit':'bank',draft,signal);
  return {submission,account:dated.label+(dated.maskedSuffix?' · '+dated.maskedSuffix:''),entry:null};
}
