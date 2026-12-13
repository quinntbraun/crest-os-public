import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];type ObjectRow=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_REFUND_HISTORY_REQUIRED');}
function object(value:unknown):ObjectRow{require(value&&typeof value==='object'&&!Array.isArray(value));return value as ObjectRow;}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function cents(row:Row){const value=text(row,'cents');require(/^[1-9][0-9]*$/.test(value));return BigInt(value);}
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
// Replay registered167's refund-due collector at the original closing boundary.
// Domain, operation and audit-chain verification must precede this comparison.
export function verifyPeriodClosingRefundHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,snapshot:ObjectRow,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(snapshot.businessId===capture.businessId&&customerDate(snapshot.throughOn)&&customerInstant(closedAt));const through=snapshot.throughOn;
 const source=(name:string)=>{const found=capture.sources.find(s=>s.source===name);require(found);return found.rows;};
 function historical(row:Row){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 const adjustments=new Map(source('crest.refund_transfer_adjustments').map(r=>[text(r,'id'),r])),lots=new Map(source('crest.customer_fund_lots').map(r=>[text(r,'id'),r]));
 const customers=new Map<string,Row>();for(const audit of source('crest_private.audit_events')){if(audit.entity_kind!=='customers'||!historical(audit))continue;const id=text(audit,'entity_id'),prior=customers.get(id);if(!prior||BigInt(text(audit,'entity_version'))>BigInt(text(prior,'entity_version')))customers.set(id,audit);}
 const events=source('crest.financial_events').filter(e=>{require(customerInstant(e.posted_at)&&customerDate(e.effective_on));return e.posted_at<=closedAt&&e.effective_on<=through;});
 const retryTotals=new Map<string,bigint>();for(const event of events){if(event.refund_transfer_adjustment_id===null)continue;const adjustment=adjustments.get(text(event,'refund_transfer_adjustment_id'));require(adjustment&&historical(adjustment));if(adjustment.kind==='retry'){const prior=text(adjustment,'prior_event_id');retryTotals.set(prior,(retryTotals.get(prior)??0n)+cents(adjustment));}}
 const due=[];for(const event of events){if(event.refund_transfer_adjustment_id===null)continue;const adjustment=adjustments.get(text(event,'refund_transfer_adjustment_id'));require(adjustment);if(adjustment.kind!=='recredit')continue;const remaining=cents(adjustment)-(retryTotals.get(text(event,'id'))??0n);if(remaining<=0n)continue;const lot=lots.get(text(adjustment,'fund_lot_id'));require(lot);const customerId=text(lot,'customer_id'),audit=customers.get(customerId);require(audit);const after=object(object(parseRecoveryJson(text(audit,'delta'))).after);require(after.id===customerId&&after.business_id===capture.businessId&&typeof after.display_name==='string');
  due.push({recreditEventId:text(event,'id'),originalEventId:text(adjustment,'original_event_id'),fundLotId:text(lot,'id'),accountId:text(lot,'account_id'),customerId,customerName:after.display_name,obligationType:event.template==='P08'?'service':event.template==='P09'?'excess':'tip_return_due',recreditedOn:text(event,'effective_on'),remainingCents:String(remaining)});
 }
 due.sort((a,b)=>compare(a.recreditedOn,b.recreditedOn)||compare(a.recreditEventId,b.recreditEventId));const expected={count:String(due.length),totalCents:String(due.reduce((sum,r)=>sum+BigInt(r.remainingCents),0n)),rows:due.slice(0,100)};
 require(isDeepStrictEqual(object(snapshot.trialBalance).refundDue,expected));return Object.freeze({refundDueCount:due.length,returnedRefundRows:expected.rows.length,refundDueHistoryIndependentlyReconstructed:true as const,externalSourceCompletenessVerified:false as const});
}
