import {expect,it} from 'vitest';
import {prepareUnclassifiedCapitalEntry as prepare,UnclassifiedCapitalEntryError} from '../../src/client/unclassified-capital-entry';
import {parseUnclassifiedCapitalRequest} from '../../src/bookkeeping/unclassified-capital-contract';
import {id} from '../support/unclassified-money-fixture';
const input=()=>({kind:'fixed_asset',label:'Synthetic washer',category:'Synthetic equipment',policyVersion:'Synthetic approved book policy',cents:'150',effectiveOn:'2026-11-01',placedInServiceOn:'',benefitStartsOn:'',benefitThroughOn:'',residualCents:'',usefulLifeMonths:'',method:''});
it('keeps unresolved depreciation fields null and produces an authoritative reviewed capital request without a new payment',()=>{
 const fields=prepare(input());expect(fields).toMatchObject({kind:'fixed_asset',approvedBasisCents:'150',placedInServiceOn:null,residualCents:null,usefulLifeMonths:null,method:null,benefitStartsOn:null,benefitThroughOn:null});
 const business=id(),evidence={reference:'Synthetic ownership and approved policy',sha256:'a'.repeat(64)},body=parseUnclassifiedCapitalRequest({schemaVersion:1,businessId:business,reference:{operationId:id(),recoveryEpoch:id(),resolutionId:id()},itemId:id(),action:'classify',cents:'150',effectiveOn:'2026-11-01',expectedGeneration:'0',cause:fields.kind,mappingId:id(),historySha256:'b'.repeat(64),expectedRevision:'0',reversesId:null,originalSourceSha256:null,cost:{incurredOn:'2026-11-01',description:'Synthetic equipment cost',vendor:'Synthetic supplier',unknownVendorReason:null,purchaseTaxCents:'10',purchaseTaxTreatment:'verified_nonrecoverable'},schedule:{...fields,id:id(),subjectId:id(),ownershipEvidence:evidence,businessUseEvidence:evidence,approvalEvidence:evidence},evidence,reason:'Synthetic approved business equipment'},business);
 expect(body.schedule.approvedBasisCents).toBe(body.cents);expect(body.cost.purchaseTaxCents).toBe('10');expect(body).not.toHaveProperty('moneyMovementId');expect(body.schedule.method).toBe(null);
});
it('preserves a reviewed manual method without inventing depreciation or mixing tax and book policy',()=>{
 expect(prepare({...input(),placedInServiceOn:'2026-11-01',residualCents:'0',usefulLifeMonths:'60',method:'Synthetic adviser calculation'})).toMatchObject({residualCents:'0',usefulLifeMonths:'60',method:'Synthetic adviser calculation'});
});
it('requires a future-benefit interval and removes irrelevant depreciation choices from a prepaid record',()=>{
 expect(prepare({...input(),kind:'prepaid',benefitStartsOn:'2026-11-01',benefitThroughOn:'2026-12-31',method:'Not applicable',residualCents:'100'})).toMatchObject({kind:'prepaid',benefitStartsOn:'2026-11-01',benefitThroughOn:'2026-12-31',placedInServiceOn:null,residualCents:null,usefulLifeMonths:null,method:null});
});
it.each([
 ['capital-kind',{kind:'automatic_depreciation'}],['capital-label',{label:''}],['capital-category',{category:''}],['capital-policy',{policyVersion:''}],
 ['distribution-amount',{cents:'0'}],['distribution-on',{effectiveOn:'2026-02-31'}],['capital-in-service',{placedInServiceOn:'2026-11-02'}],
 ['capital-residual',{residualCents:'151'}],['capital-life',{usefulLifeMonths:'0'}],['capital-life',{usefulLifeMonths:'12.5'}],['capital-method',{method:'a'.repeat(201)}],
 ['capital-benefit-start',{kind:'prepaid',benefitStartsOn:'2026-10-31',benefitThroughOn:'2026-12-31'}],['capital-benefit-through',{kind:'prepaid',benefitStartsOn:'2026-11-01',benefitThroughOn:'2026-10-31'}],
])('identifies %s without silently selecting a policy or repairing facts', (field,change)=>{
 try{prepare({...input(),...change});throw Error('INVALID_CAPITAL_ACCEPTED');}catch(error){expect(error).toBeInstanceOf(UnclassifiedCapitalEntryError);expect((error as UnclassifiedCapitalEntryError).field).toBe(field);}
});
