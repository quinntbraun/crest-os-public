import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {reconciliationFixture} from '../fixtures/reconciliation';
import {parseReconciliationReview,parseReconciliationApproval,parseReconciliationPlan,parseReconciliationOutcome,parseReconciliationCurrent} from '../../src/bookkeeping/statement-reconciliation-contract';
function continuing(){
 const f=reconciliationFixture(),source={reference:'Original synthetic deposit',sha256:'b'.repeat(64)},rowId=randomUUID();
 const carry={kind:'opening',movementId:null,eventId:null,...source,effectiveOn:'2026-06-01',signedCents:'100',expectedClearOn:'2026-06-08',reason:'Original deposit pending'};
 const review={...f.review,previousReconciliationId:randomUUID(),openingAllocations:[{statementRowId:rowId,...source,signedCents:'60'}],timingEvidence:[{kind:'opening' as const,...source,expectedClearOn:'2026-06-11',reason:'Remaining40 documented'}]};
 const plan={...f.plan,continuityKind:'continuing',previousReconciliationId:review.previousReconciliationId,previousPlanSha256:'c'.repeat(64),previousGeneration:'1',previousClosingCents:'10000',previousThroughOn:'2026-06-06',carriedTimingSources:[carry],startsOn:'2026-06-07',endsOn:'2026-06-10',closingCents:'10060',openingStockCents:'10100',openingTimingSources:[{...source,cents:'100'}],bookCents:'10100',supportedOutstandingCents:'40',openingAllocations:review.openingAllocations,timingItems:[{...carry,signedCents:'40',expectedClearOn:'2026-06-11',reason:'Remaining40 documented'}]};
 return {...f,review,plan};
}
it('checks exact initial and continuing wire metadata with signed cents and partial opening capacity',()=>{
 const f=reconciliationFixture();expect(parseReconciliationPlan(f.plan,f.businessId,f.review)).toEqual(f.plan);
 const c=continuing();expect(parseReconciliationPlan(c.plan,c.businessId,c.review)).toEqual(c.plan);
});
it('keeps an unsupported timing review visibly unready rather than inventing zero outstanding',()=>{
 const f=continuing(),review={...f.review,timingEvidence:[]},plan={...f.plan,supportedOutstandingCents:'0',bookDifferenceCents:'40',timingItems:f.plan.timingItems.map(row=>({...row,expectedClearOn:null,reason:null})),checks:{...f.plan.checks,timing_supported:false,book_ties:false},readyForApprovalReview:false};
 expect(parseReconciliationPlan(plan,f.businessId,review).readyForApprovalReview).toBe(false);
});
it.each(['wrong-business','wrong-statement','wrong-prior','gap','wrong-total','wrong-note','wrong-ready','unknown-field','wrong-capacity'])('refuses an inconsistent %s plan',fault=>{
 const f=continuing();let plan:unknown=f.plan;
 if(fault==='wrong-business')plan={...f.plan,businessId:randomUUID()};
 if(fault==='wrong-statement')plan={...f.plan,statementId:randomUUID()};
 if(fault==='wrong-prior')plan={...f.plan,previousReconciliationId:randomUUID()};
 if(fault==='gap')plan={...f.plan,startsOn:'2026-06-08'};
 if(fault==='wrong-total')plan={...f.plan,supportedOutstandingCents:'41'};
 if(fault==='wrong-note')plan={...f.plan,timingItems:f.plan.timingItems.map(row=>({...row,reason:'Changed source review'}))};
 if(fault==='wrong-ready')plan={...f.plan,readyForApprovalReview:false};
 if(fault==='unknown-field')plan={...f.plan,extra:true};
 if(fault==='wrong-capacity')plan={...f.plan,carriedTimingSources:f.plan.carriedTimingSources.map(row=>({...row,signedCents:'20'}))};
 expect(()=>parseReconciliationPlan(plan,f.businessId,f.review)).toThrow();
});
it('refuses malformed inputs, duplicates, zero clearance and mixed statement approval identities',()=>{
 const f=continuing(),row=f.review.openingAllocations[0]!;
 for(const edit of [{openingAllocations:[row,row]},{openingAllocations:[{...row,signedCents:'0'}]},{timingEvidence:[...f.review.timingEvidence,...f.review.timingEvidence]},{draftRevision:'0'},{previousReconciliationId:'bad'}])expect(()=>parseReconciliationReview({...f.review,...edit})).toThrow();
 expect(()=>parseReconciliationApproval({...f.approval,review:{...f.review,statementId:randomUUID()}})).toThrow();
});
it('separates exact original receipts and current status, with explicit ancestor invalidation',()=>{
 const f=reconciliationFixture(),saved={state:'committed',receipt:f.receipt};expect(parseReconciliationOutcome(saved,f.businessId,f.reference,f.approval,f.actorId)).toEqual(saved);
 for(const edit of [{generation:'2'},{draftRevision:'2'},{planSha256:'e'.repeat(64)},{approvedBy:randomUUID()},{operationId:randomUUID()}])expect(()=>parseReconciliationOutcome({state:'committed',receipt:{...f.receipt,...edit}},f.businessId,f.reference,f.approval,f.actorId)).toThrow();
 expect(parseReconciliationOutcome({state:'review_required'},f.businessId,f.reference)).toEqual({state:'review_required'});
 expect(()=>parseReconciliationOutcome({state:'absent'},f.businessId,f.reference,f.approval)).toThrow();
 expect(()=>parseReconciliationCurrent({state:'current',receipt:f.receipt,currentPlanSha256:'c'.repeat(64)},f.businessId,f.statementId)).toThrow();
 expect(parseReconciliationCurrent({state:'needs_review',receipt:f.receipt,currentPlanSha256:null,reason:'ancestor'},f.businessId,f.statementId).state).toBe('needs_review');
});
