import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceSqlRow} from './fee-source-hashes.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Source=CurrentBusinessRows['sources'][number];type Row=Source['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_COST_HISTORY_REQUIRED');}
function text(row:Row,key:string){const v=row[key];require(typeof v==='string');return v;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key));
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
// Reproduce registered167 cost-root selection over immutable retained history,
// restricted to operations already committed when this close was recorded.
// This proves recorded cost membership, not missing external purchase coverage.
export function verifyPeriodClosingCostHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,costs:Record<string,unknown>,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(customerInstant(closedAt)&&customerDate(costs.throughOn)&&costs.businessId===capture.businessId);
 const throughOn=costs.throughOn;
 const source=(name:string)=>{const s=capture.sources.find(s=>s.source===name);require(s);return s;};
 function historical(row:Row){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 function fingerprint(s:Source,row:Row){
  const special=s.columns.filter(c=>s.types[c]==='jsonb'||s.types[c]==='uuid[]'),columns=s.columns.filter(c=>!special.includes(c)),types=Object.fromEntries(columns.map(c=>[c,s.types[c]!])),plain=Object.fromEntries(columns.map(c=>[c,row[c]!]));
  const typed=feeSourceSqlRow({...s,columns,types},plain);
  for(const c of special){if(row[c]===null){typed[c]=null;continue;}if(s.types[c]==='jsonb'){typed[c]=json(row,c);continue;}const value=text(row,c);require(value.startsWith('{')&&value.endsWith('}'));const ids=value==='{}'?[]:value.slice(1,-1).split(',');require(ids.every(customerUuid));typed[c]=ids;}
  return createHash('sha256').update(postgresJsonb(typed)).digest('hex');
 }
 let revisions=0,posts=0;const billRoots=new Set<string>();
 for(const kind of ['expense','bill'] as const){
  const expense=kind==='expense',s=source(expense?'crest.expense_revisions':'crest.supplier_bill_draft_revisions'),p=source(expense?'crest.posted_expenses':'crest.supplier_payables'),key=expense?'expense_id':'bill_id',date=expense?'paidOn':'incurredOn';
  const facts=s.rows.filter(historical),factIds=new Set(facts.map(r=>text(r,key))),posted=p.rows.filter(r=>typeof r[key]==='string'&&factIds.has(r[key])).filter(historical),roots=new Set<string>();
  for(const row of facts){const payload=json(row,'payload');require(payload&&typeof payload==='object'&&!Array.isArray(payload));const on=(payload as Record<string,unknown>)[date];require(customerDate(on));if(on<=throughOn)roots.add(text(row,key));}
  for(const row of posted){const on=expense?row.incurred_on:(json(row,'review') as Record<string,unknown>).incurredOn;require(customerDate(on));if(on<=throughOn)roots.add(text(row,key));}
  if(!expense)for(const id of roots)billRoots.add(id);
  const expectedRevisions=facts.filter(r=>roots.has(text(r,key))).sort((a,b)=>compare(text(a,key),text(b,key))||(BigInt(text(a,'revision'))<BigInt(text(b,'revision'))?-1:1)).map(r=>({businessId:capture.businessId,[expense?'expenseId':'billId']:text(r,key),revision:text(r,'revision'),operationId:text(r,'operation_id'),actorId:text(r,'actor_id'),recordedAt:text(r,'recorded_at'),payload:json(r,'payload')}));
  const expectedPosts=posted.filter(r=>roots.has(text(r,key))).sort((a,b)=>compare(text(a,'id'),text(b,'id'))).map(r=>({id:text(r,'id'),[expense?'expenseId':'billId']:text(r,key),revision:text(r,expense?'expense_revision':'bill_revision'),incurredOn:expense?text(r,'incurred_on'):(json(r,'review') as Record<string,unknown>).incurredOn,...(expense?{paidOn:text(r,'paid_on')}:{}),grossCents:text(r,'gross_cents'),sourceSha256:fingerprint(p,r)}));
  require(isDeepStrictEqual(costs[expense?'expenseRevisions':'billRevisions'],expectedRevisions)&&isDeepStrictEqual(costs[expense?'postedExpenses':'postedBills'],expectedPosts));revisions+=expectedRevisions.length;posts+=expectedPosts.length;
 }
 const cancellations=[...operations.values()].filter(op=>op.command_type==='finance.supplier_draft.cancel'&&historical(op)).map(op=>json(op,'result') as Record<string,unknown>).filter(r=>typeof r.billId==='string'&&billRoots.has(r.billId)).sort((a,b)=>compare(String(a.billId),String(b.billId)));
 require(isDeepStrictEqual(costs.supplierCancellations,cancellations));
 return Object.freeze({revisionCount:revisions,postedCostCount:posts,cancellationCount:cancellations.length,retainedCostInventoryMembershipVerified:true as const,externalCostCompletenessVerified:false as const});
}
