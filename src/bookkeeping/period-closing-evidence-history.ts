import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];type ObjectRow=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EVIDENCE_HISTORY_REQUIRED');}
function object(value:unknown):ObjectRow{require(value&&typeof value==='object'&&!Array.isArray(value));return value as ObjectRow;}
function rows(value:unknown){require(Array.isArray(value));return value.map(object);}
function text(row:Row,key:string){const v=row[key];require(typeof v==='string');return v;}
const json=(row:Row,key:string)=>row[key]===null?null:parseRecoveryJson(text(row,key));
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
// Consistency of retained evidence, after the domain/operation/audit proofs.
// Original file records are not proof that external file objects are available.
export function verifyPeriodClosingEvidenceHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,snapshot:ObjectRow,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(snapshot.businessId===capture.businessId&&customerInstant(closedAt));
 const source=(name:string)=>{const s=capture.sources.find(s=>s.source===name);require(s);return s.rows;};
 function historical(row:Row){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 const components=object(snapshot.components),costs=object(components.costs),expenseIds=new Set(rows(costs.expenseRevisions).map(r=>r.expenseId)),billIds=new Set(rows(costs.billRevisions).map(r=>r.billId));
 const receiptRows=source('crest.expense_receipt_revisions').filter(r=>expenseIds.has(r.expense_id)&&historical(r)).sort((a,b)=>compare(text(a,'receipt_id'),text(b,'receipt_id'))||(BigInt(text(a,'revision'))<BigInt(text(b,'revision'))?-1:1)).map(r=>({receiptVersion:text(r,'revision'),operationId:text(r,'operation_id'),actorId:text(r,'actor_id'),recordedAt:text(r,'recorded_at'),reservation:json(r,'reservation'),candidate:json(r,'candidate')}));
 require(isDeepStrictEqual(object(components.costDuplicates).receiptRevisions,receiptRows)&&isDeepStrictEqual(object(components.documentDuplicates).receiptRevisions,receiptRows));
 const originals=source('crest.supplier_bill_originals').filter(r=>billIds.has(r.bill_id)&&historical(r)).sort((a,b)=>compare(text(a,'id'),text(b,'id'))).map(r=>({id:text(r,'id'),billId:text(r,'bill_id'),billRevision:text(r,'bill_revision'),documentReference:text(r,'document_reference'),sha256:text(r,'file_sha256')}));
 require(isDeepStrictEqual(object(components.documentDuplicates).supplierOriginals,originals));
 const latest=new Map<string,Row>();
 for(const r of source('crest.period_close_physical_counts'))if(r.period_id===snapshot.periodId&&historical(r)){const id=text(r,'account_id'),prior=latest.get(id);if(!prior||BigInt(text(r,'revision'))>BigInt(text(prior,'revision')))latest.set(id,r);}
 const balances=object(components.balances),accounts=new Map(rows(balances.rows).map(r=>[r.accountId,r]));
 const expected=[...latest.values()].sort((a,b)=>compare(text(a,'account_id'),text(b,'account_id'))).map(r=>{
  const cash=r.kind==='cash_count';require(cash||r.kind==='check_inventory');
  const items=source(cash?'crest.period_close_cash_count_locations':'crest.period_close_check_count_items').filter(i=>i.count_id===r.id).sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1).map(i=>cash?{itemId:text(i,'item_id'),location:text(i,'location'),amountCents:text(i,'amount_cents')}:{itemId:text(i,'item_id'),sourceNamespace:text(i,'source_namespace'),externalId:text(i,'external_id'),payer:text(i,'payer'),receivedOn:text(i,'received_on'),datedOn:text(i,'dated_on'),amountCents:text(i,'amount_cents'),evidence:{reference:text(i,'evidence_reference'),sha256:text(i,'evidence_sha256')}});
  const account=accounts.get(r.account_id),op=operations.get(text(r,'operation_id'))!;
  return {receipt:json(op,'result'),observedAt:text(r,'observed_at'),recordedAt:text(r,'recorded_at'),recordedBy:text(r,'recorded_by'),reason:text(r,'reason'),evidence:{reference:text(r,'evidence_reference'),sha256:text(r,'evidence_sha256')},sourceState:text(r,'source_state'),detail:{kind:r.kind,[cash?'locations':'checks']:items},sourceCurrent:Boolean(account&&r.source_sha256===balances.sourceSha256&&r.period_generation===balances.periodGeneration&&r.as_of_on===balances.asOfOn&&r.book_cents===account.bookCents&&r.source_state===account.sourceState)};
 });
 require(isDeepStrictEqual(object(components.physicalCounts).rows,expected));
 return Object.freeze({receiptRevisions:receiptRows.length,supplierOriginals:originals.length,latestPhysicalCounts:expected.length,retainedEvidenceMembershipVerified:true as const,originalFilesAvailableVerified:false as const,historicalBalanceInventoryVerified:false as const});
}
