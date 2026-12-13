import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';

export const clearingLabels={
  customer_payment:'Customer funds',
  owner_contribution:'Owner contribution',
  borrowing:'Borrowing',
  transfer_arrival:'Transfer received',
  supplier_refund_claim:'Supplier claim paid',
  supplier_refund_cost:'Supplier refund',
  other_income:'Other income',
  debt_principal:'Debt principal',
  tax_payable_settlement:'Tax payment',
} as const;
export type ClearingCause=keyof typeof clearingLabels;
export type ClearingKind='inflow'|'outflow'|'claim';
export type ClearingSection='directory'|'choices'|'history';
export type ClearingQuery=Readonly<{
  kind:ClearingKind;section:ClearingSection;cause:ClearingCause|null;itemId:string|null;filter:string;offset:number;
}>;
export type ClearingInput=Readonly<{
  kind:ClearingKind;cause:ClearingCause;action:'classify'|'reverse';itemId:string|null;targetId:string|null;
  reversesId:string|null;cents:string;effectiveOn:string;reason:string;evidence:{reference:string;sha256:string};
  detail:null|'bank_interest'|'documented_non_service'|{lender:string;agreementReference:string}
    |{supplier:string;claimReference:string;unconditional:true};
}>;
export type ClearingAccount=Readonly<{id:string;mappingId:string;code:string;name:string;version:string}>;
export type ClearingPreview=Readonly<{
  sha256:string;businessId:string;actorId:string;recoveryEpoch:string;businessOn:string;
  actualOn:string|null;sourceLabel:string|null;targetLabel:string;unresolvedCents:string|null;
  remainingCents:string|null;capacityCents:string|null;holding:ClearingAccount;target:ClearingAccount;
}>;
export type ClearingItem=Readonly<{
  id:string;eventId:string;effectiveOn:string;dueOn:string;cents:string;remainingCents:string;label:string;
  channel:string;channelId:string;fundingOriginId:string|null;
}>;
export type ClearingChoice=Readonly<{id:string;label:string;effectiveOn:string|null;capacityCents:string|null}>;
export type ClearingHistory=Readonly<{
  id:string;eventId:string;effectiveOn:string;action:'classify'|'reverse'|'return'|'bank_recredit';
  cause:ClearingCause|'mistaken_return';targetId:string|null;reversesId:string|null;cents:string;
  sourceSha256:string;label:string;evidence:string;reason:string;remainingCents:string;
}>;
export type ClearingRows={directory:ClearingItem;choices:ClearingChoice;history:ClearingHistory};
export type ClearingPage<S extends ClearingSection>=Readonly<{
  businessId:string;businessOn:string;recoveryEpoch:string;total:number;request:ClearingQuery;rows:readonly ClearingRows[S][];
}>;

export function requireClearing(ok:unknown):asserts ok {
  if(!ok)throw Error('CLEARING_REVIEW_REQUIRED');
}
const check:typeof requireClearing=requireClearing;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const note=(v:unknown):v is string=>financeAccountReviewReason(v)&&[...v].length<=200;
const amount=(v:unknown):v is string=>isFinanceCents(v)&&v!=='0';
const sourceLabel=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=2200&&!/[\r\n]/.test(v);
const isKind=(v:unknown):v is ClearingKind=>v==='inflow'||v==='outflow'||v==='claim';
const isCause=(v:unknown):v is ClearingCause=>typeof v==='string'&&Object.hasOwn(clearingLabels,v);
const hasTarget=(cause:ClearingCause)=>cause!=='borrowing'&&cause!=='other_income';
const causeMatches=(kind:ClearingKind,cause:ClearingCause)=>
  kind==='claim'?cause==='supplier_refund_cost':(kind==='outflow')===(cause==='debt_principal'||cause==='tax_payable_settlement');

export function parseClearingQuery(value:unknown):ClearingQuery {
  check(exact(value,['kind','section','cause','itemId','filter','offset'])&&isKind(value.kind)&&
    (value.section==='directory'||value.section==='choices'||value.section==='history')&&
    (value.section==='choices'?isCause(value.cause)&&causeMatches(value.kind,value.cause)&&hasTarget(value.cause)&&
      value.cause!=='owner_contribution':value.cause===null)&&
    (value.section==='directory'||value.kind==='claim'?value.itemId===null:customerUuid(value.itemId))&&
    !(value.section==='directory'&&value.kind==='claim')&&
    typeof value.filter==='string'&&value.filter.length<=160&&!/\p{Cc}/u.test(value.filter)&&
    typeof value.offset==='number'&&value.offset>=0&&value.offset<=1000000&&value.offset%25===0);
  return Object.freeze(value) as ClearingQuery;
}

export function parseClearingInput(value:unknown):ClearingInput {
  check(exact(value,['kind','action','cause','itemId','targetId','reversesId','cents','effectiveOn','detail','evidence','reason'])
    &&isKind(value.kind)&&isCause(value.cause)&&causeMatches(value.kind,value.cause)
    &&(value.kind==='claim'?value.itemId===null:customerUuid(value.itemId))
    &&(hasTarget(value.cause)?customerUuid(value.targetId):value.targetId===null)
    &&(value.action==='classify'?value.reversesId===null:value.action==='reverse'&&customerUuid(value.reversesId))
    &&amount(value.cents)&&customerDate(value.effectiveOn)&&value.effectiveOn>='1900-01-01'
    &&exact(value.evidence,['reference','sha256'])&&note(value.evidence.reference)&&hash(value.evidence.sha256)
    &&financeAccountReviewReason(value.reason));
  const detail=value.detail;
  if(value.action==='reverse')check(detail===null);
  else if(value.cause==='borrowing')check(exact(detail,['lender','agreementReference'])&&note(detail.lender)&&note(detail.agreementReference));
  else if(value.cause==='other_income')check(detail==='bank_interest'||detail==='documented_non_service');
  else if(value.kind==='claim')check(exact(detail,['supplier','claimReference','unconditional'])&&note(detail.supplier)
    &&note(detail.claimReference)&&detail.unconditional===true);
  else check(detail===null);
  if(detail&&typeof detail==='object')Object.freeze(detail);
  Object.freeze(value.evidence);
  return Object.freeze(value) as ClearingInput;
}

function validateRow(row:unknown,request:ClearingQuery) {
  if(request.section==='directory'){
    check(exact(row,['id','eventId','effectiveOn','dueOn','cents','remainingCents','label','channel','channelId','fundingOriginId'])
      &&customerUuid(row.id)&&customerUuid(row.eventId)&&customerDate(row.effectiveOn)&&customerDate(row.dueOn)
      &&amount(row.cents)&&isFinanceCents(row.remainingCents)&&BigInt(row.remainingCents)<=BigInt(row.cents)
      &&sourceLabel(row.label)&&sourceLabel(row.channel)&&customerUuid(row.channelId)
      &&(request.kind==='inflow'?customerUuid(row.fundingOriginId):row.fundingOriginId===null));
  }else if(request.section==='choices'){
    check(exact(row,['id','label','effectiveOn','capacityCents'])&&customerUuid(row.id)&&sourceLabel(row.label)
      &&(request.cause==='customer_payment'?row.effectiveOn===null&&row.capacityCents===null:
        customerDate(row.effectiveOn)&&typeof row.capacityCents==='string'&&/^[1-9][0-9]{0,29}$/.test(row.capacityCents)));
  }else{
    check(exact(row,['id','eventId','effectiveOn','action','cause','targetId','reversesId','cents','sourceSha256',
      'label','evidence','reason','remainingCents'])&&customerUuid(row.id)&&customerUuid(row.eventId)&&customerDate(row.effectiveOn)
      &&amount(row.cents)&&isFinanceCents(row.remainingCents)&&BigInt(row.remainingCents)<=BigInt(row.cents)
      &&hash(row.sourceSha256)&&sourceLabel(row.label)&&sourceLabel(row.evidence)&&financeAccountReviewReason(row.reason));
    if(row.cause==='mistaken_return')check(request.kind==='inflow'&&row.targetId===null&&
      (row.action==='return'||row.action==='bank_recredit'));
    else check(isCause(row.cause)&&causeMatches(request.kind,row.cause)&&(row.action==='classify'||row.action==='reverse')
      &&(hasTarget(row.cause)?customerUuid(row.targetId):row.targetId===null));
    check(row.action==='reverse'||row.action==='bank_recredit'?
      customerUuid(row.reversesId)&&row.id!==row.reversesId&&row.remainingCents==='0':row.reversesId===null);
  }
  return Object.freeze(row);
}

export function parseClearingPage<S extends ClearingSection>(
  raw:unknown,business:string,epoch:string,request:ClearingQuery&{section:S},
):ClearingPage<S>{
  check(exact(raw,['businessId','businessOn','recoveryEpoch','total','rows','request'])&&raw.businessId===business&&
    raw.recoveryEpoch===epoch&&customerDate(raw.businessOn)&&Array.isArray(raw.rows)&&typeof raw.total==='number'
    &&Number.isSafeInteger(raw.total)&&raw.total>=0&&raw.rows.length===Math.max(0,Math.min(25,raw.total-request.offset)));
  const echoed=parseClearingQuery(raw.request);
  check(Object.keys(echoed).every(key=>echoed[key as keyof ClearingQuery]===request[key as keyof ClearingQuery]));
  const rows=raw.rows.map(row=>validateRow(row,request)) as ClearingRows[S][];
  check(new Set(rows.map(r=>r.id)).size===rows.length);
  return Object.freeze({businessId:business,recoveryEpoch:epoch,businessOn:raw.businessOn,total:raw.total,request,rows:Object.freeze(rows)});
}

function account(raw:unknown):ClearingAccount {
  check(exact(raw,['id','mappingId','code','name','version'])&&customerUuid(raw.id)&&customerUuid(raw.mappingId)
    &&customerVersion(raw.version)&&sourceLabel(raw.name)&&sourceLabel(raw.code));
  return Object.freeze(raw) as ClearingAccount;
}
export function parseClearingPreview(raw:unknown,business:string,actor:string,epoch:string,input:ClearingInput):ClearingPreview {
  check(exact(raw,['sha256','businessId','actorId','recoveryEpoch','businessOn','actualOn','sourceLabel',
    'targetLabel','unresolvedCents','remainingCents','capacityCents','holding','target'])&&hash(raw.sha256)
    &&raw.businessId===business&&raw.actorId===actor&&raw.recoveryEpoch===epoch&&customerDate(raw.businessOn)
    &&input.effectiveOn<=raw.businessOn&&sourceLabel(raw.targetLabel)
    &&(raw.capacityCents===null||typeof raw.capacityCents==='string'&&/^[1-9][0-9]{0,29}$/.test(raw.capacityCents)
      &&BigInt(raw.capacityCents)>=BigInt(input.cents)));
  const holding=account(raw.holding),target=account(raw.target);
  check(holding.id!==target.id&&holding.code===(input.kind==='claim'?'1120':input.kind==='outflow'?'1190':'2390'));
  const targetCode={customer_payment:'2000',borrowing:'2300',other_income:'4200',transfer_arrival:'1060',
    owner_contribution:'3100',debt_principal:'2300',tax_payable_settlement:'2100',supplier_refund_claim:'1120',
    supplier_refund_cost:null}[input.cause];
  check(targetCode===null||target.code===targetCode);
  if(input.kind==='claim')check(raw.actualOn===null&&raw.sourceLabel===null&&raw.remainingCents===null&&raw.unresolvedCents===null);
  else check(customerDate(raw.actualOn)&&raw.actualOn<=input.effectiveOn&&sourceLabel(raw.sourceLabel)
    &&isFinanceCents(raw.remainingCents)&&isFinanceCents(raw.unresolvedCents)
    &&BigInt(raw.unresolvedCents)+(input.action==='classify'?-1n:1n)*BigInt(input.cents)===BigInt(raw.remainingCents));
  return Object.freeze(raw) as ClearingPreview;
}
