import {expect,it} from 'vitest';
import {periodCloseRequirements,preparePeriodCloseReview} from '../../src/bookkeeping/period-close-review';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const proof={reference:'Synthetic independent close evidence',sha256:'a'.repeat(64)};
function fixture(){
 const amount='9007199254740993',throughOn='2026-06-30';
 const trialBalance={schemaVersion:12,businessId:id(1),currency:'USD',throughOn,observedAt:'2026-07-01T00:00:00.000000Z',timeZone:'UTC',coverageStart:'2026-06-01',postedEventCount:'1',
  coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates:[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27']},
  controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},refundDue:{count:'0',totalCents:'0',rows:[]},
  rows:[{accountId:id(3),code:'1000',name:'Synthetic bank',accountType:'asset',normalSide:'debit',active:true,debitCents:amount,creditCents:'0',balanceCents:amount},{accountId:id(4),code:'3000',name:'Synthetic equity',accountType:'equity',normalSide:'credit',active:true,debitCents:'0',creditCents:amount,balanceCents:'-'+amount}],
  totals:{debitCents:amount,creditCents:amount,debitBalanceCents:amount,creditBalanceCents:amount}};
 return {period:{id:id(2),businessId:id(1),startsOn:'2026-06-01',throughOn,timeZone:'UTC',openingBoundary:true,state:'open',generation:'0'},trialBalance,sourceSha256:'b'.repeat(64),checks:periodCloseRequirements.map(requirement=>({requirement,state:'verified',evidence:proof})),exceptionsComplete:true,exceptions:[] as {id:string;kind:string;description:string;evidence:typeof proof}[],disclosure:null as null|{exceptionIds:string[];reason:string;evidence:typeof proof}};
}
const prepare=(value:unknown,generation='0')=>preparePeriodCloseReview(value,id(1),id(2),generation);
it('refuses final close review before the last local day has elapsed',()=>{
 const input=fixture();input.trialBalance.observedAt='2026-06-30T23:59:59.999999Z';expect(()=>prepare(input)).toThrow();input.trialBalance.observedAt='2026-06-15T00:00:00.000000Z';expect(()=>prepare(input)).toThrow();
});
it('keeps unchanged economic facts stable across a later observation while binding source changes',()=>{
 const first=fixture(),later=structuredClone(first);later.trialBalance.observedAt='2026-07-02T00:00:00.000000Z';expect(prepare(later).reviewSha256).toBe(prepare(first).reviewSha256);later.sourceSha256='c'.repeat(64);expect(prepare(later).reviewSha256).not.toBe(prepare(first).reviewSha256);
});
it('binds exact big integer totals, report and generation without authorizing a lock or complete-book claim',()=>{
 const input=fixture(),review=prepare(input);expect(review).toMatchObject({state:'review_ready',kind:'clean',lockAuthorized:false,lockPerformed:false,completeBooks:false});expect(review.basis.report.totals.debitCents).toBe('9007199254740993');expect(prepare(input).reviewSha256).toBe(review.reviewSha256);
 input.trialBalance.rows[0]!.name='Changed after preparation';expect(review.basis.report.rows[0]!.name).toBe('Synthetic bank');expect(Object.isFrozen(review.basis.report.rows[0])).toBe(true);
});
it('does not infer a missing control or exception inventory from a balanced ledger',()=>{
 const input=fixture();input.checks=[];input.exceptionsComplete=false;const review=prepare(input);expect(review.state).toBe('needs_review');expect(review.blockers.filter(row=>row.code==='control_unavailable')).toHaveLength(periodCloseRequirements.length);expect(review.blockers).toContainEqual({code:'exception_inventory_incomplete'});
});
it('permits an explicitly disclosed draft or unbilled exception only as a qualified review',()=>{
 const input=fixture();input.exceptions=[{id:id(5),kind:'unbilled_work',description:'Synthetic unbilled completed service',evidence:proof}];expect(prepare(input).blockers).toContainEqual({code:'exception_disclosure_required',exceptionId:id(5)});
 input.disclosure={exceptionIds:[id(5)],reason:'Synthetic incomplete-period disclosure',evidence:proof};expect(prepare(input)).toMatchObject({state:'review_ready',kind:'qualified',completeBooks:false});
 input.checks[0]!.state='needs_review';expect(prepare(input).state).toBe('needs_review');
});
it('cannot qualify away unresolved suspense, duplicates, classification or unknown exceptions',()=>{
 for(const kind of ['suspense','duplicate_candidate','tax_classification','opening','reconciliation','other']){const input=fixture();input.exceptions=[{id:id(5),kind,description:'Synthetic unresolved exception',evidence:proof}];input.disclosure={exceptionIds:[id(5)],reason:'Synthetic attempted waiver',evidence:proof};expect(prepare(input).blockers).toContainEqual({code:'exception_resolution_required',exceptionId:id(5)});}
});
it('refuses a forged balance, foreign report, stale generation, wrong zone or incomplete calendar month',()=>{
 for(const mutate of[(v:ReturnType<typeof fixture>)=>{v.trialBalance.rows[0]!.balanceCents='1';},(v:ReturnType<typeof fixture>)=>{v.trialBalance.businessId=id(8);},(v:ReturnType<typeof fixture>)=>{v.period.generation='2';},(v:ReturnType<typeof fixture>)=>{v.period.timeZone='America/Indiana/Indianapolis';},(v:ReturnType<typeof fixture>)=>{v.period.throughOn='2026-06-29';}]){const input=fixture();mutate(input);expect(()=>prepare(input)).toThrow();}
});
it('keeps an existing lock and missing opening coverage visible as hard blockers',()=>{
 const input=fixture();input.period.state='locked';input.period.generation='1';input.trialBalance.coverage.openingBalancesIncluded=false;input.trialBalance.coverageStart='2026-06-02';expect(prepare(input,'1').blockers).toEqual(expect.arrayContaining([{code:'period_locked'},{code:'opening_not_recorded'},{code:'opening_coverage_gap'}]));
});
it('rejects duplicate checks and disclosures of nonexistent exceptions',()=>{
 const input=fixture();input.checks[1]=input.checks[0]!;expect(()=>prepare(input)).toThrow();const other=fixture();other.disclosure={exceptionIds:[id(9)],reason:'Synthetic unsupported exception',evidence:proof};expect(()=>prepare(other)).toThrow();
});

it('requires explicit fee mode and preserves fee source proof through close review',()=>{
 const legacy=fixture();const input={...legacy,trialBalance:{...legacy.trialBalance,schemaVersion:13,coverage:{...legacy.trialBalance.coverage,templates:[...legacy.trialBalance.coverage.templates.slice(0,-1),'P17','P18','P19','P20','P27']},controls:{...legacy.trialBalance.controls,feeSourcesTie:true}}};
 expect(()=>prepare(input)).toThrow();const checked=preparePeriodCloseReview(input,id(1),id(2),'0',true);expect(checked.basis.report.schemaVersion).toBe(13);expect(checked.basis.report.controls).toHaveProperty('feeSourcesTie',true);expect(checked.lockAuthorized).toBe(false);
 expect(()=>preparePeriodCloseReview({...input,trialBalance:{...input.trialBalance,controls:{...input.trialBalance.controls,feeSourcesTie:false}}},id(1),id(2),'0',true)).toThrow();expect(()=>preparePeriodCloseReview(legacy,id(1),id(2),'0',true)).toThrow();
});
