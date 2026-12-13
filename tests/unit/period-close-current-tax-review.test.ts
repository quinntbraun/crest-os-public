import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
vi.mock('server-only',()=>({}));
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
import {parsePeriodCloseOwnerWorkspace} from '../../src/bookkeeping/period-close-owner-workspace-contract';
import {parseCloseBalanceReviews} from '../../src/bookkeeping/period-close-balance-review-contract';
const original=JSON.parse(readFileSync('tests/fixtures/period-close167/synthetic-owner-cost-workspace.json','utf8'));
function current(){
 const w=structuredClone(original),base=parsePeriodCloseOwnerWorkspace(w,w.businessId,w.requestedOn,true,'actualReturn',true);if(base.state!=='review')throw Error('fixture');
 const taxAccounts=base.balances.rows.filter(r=>r.controlKind==='tax_payable');expect(taxAccounts.length).toBeGreaterThan(0);for(const row of w.balanceReviews.rows)if(taxAccounts.some(a=>a.accountId===row.accountId))Object.assign(row,{reviewOperationId:'10000000-0000-4000-8000-000000000999',reviewSequence:'1',decision:'verified',sourceCurrent:true,verified:true});
 const balanceReviews=parseCloseBalanceReviews(w.balanceReviews,base.balances);
 w.review={state:'period_in_progress',businessId:w.businessId,requestedOn:w.requestedOn,today:'2026-07-15',period:w.period,workflow:base.workflow,reconciliations:null,balances:base.balances,physicalCounts:base.physicalCounts,workDisclosures:w.workDisclosures,outstanding:base.outstanding,balanceReviews,lockAuthorized:false,lockPerformed:false,completeBooks:false};
 const body={profile:'crest.period-close-tax-classifications.v1',businessId:w.businessId,periodId:w.period.id,periodGeneration:w.period.generation,periodState:w.period.state,startsOn:w.period.startsOn,throughOn:w.period.throughOn,timeZone:w.period.timeZone,asOfOn:'2026-07-15',profiles:[{id:'10000000-0000-4000-8000-000000000997',version:'1',effectiveFrom:'2026-01-01',jurisdiction:'Synthetic current-tax protocol',applicability:'tip',serviceId:null,treatment:'non_taxable',rate:null,synthetic:true,verificationEvidence:'Synthetic recorded source reference',firstUseOn:'2026-07-03',lastUseOn:'2026-07-03',invoiceItemCount:'0',tipCount:'1',scopeIssueCount:'0',exemptionIssueCount:'0'}],invoiceItemCount:'0',tipCount:'1',costs:{postedExpenseCount:'0',supplierBillCount:'0',openingPayableCount:'0',reviewedCostCount:'0',purchaseTaxCents:'0',issues:[]},postedClassificationReferencesRead:true,missingTaxSourcesVerified:false,sourceCompletenessVerified:false,completeExceptionInventory:false,lockAuthorized:false,lockPerformed:false};
 w.taxClassifications={...body,sourceSha256:createHash('sha256').update(feeSourceJsonb(body)).digest('hex')};return w;
}
const parse=(w:ReturnType<typeof current>)=>parsePeriodCloseOwnerWorkspace(w,w.businessId,w.requestedOn,true,'actualReturn',true,false,{taxClassifications:true});
it('shows current tax problems after a balance review while keeping the final monthly checklist unavailable',()=>{const view=parse(current());expect(view.state).toBe('review');if(view.state!=='review')throw Error('fixture');expect(view.periodInProgress).toBe(true);expect(view.checks).toHaveLength(0);expect(view.taxClassificationControl).toMatchObject({state:'needs_review',balanceState:'verified',completeMonthEnd:false,lockAuthorized:false,exceptionResolutionAvailable:false});expect(view.taxClassificationControl?.exceptions).toHaveLength(1);expect(view.taxClassificationControl?.exceptions[0]?.kind).toBe('tax_classification');expect(view.lockAuthorized).toBe(false);});
it('rejects an injected final checklist in a current-period response',()=>{const w=current();w.review.checks=[{requirement:'tax_classification',state:'verified'}];expect(()=>parse(w)).toThrow();});
