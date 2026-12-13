import {parsePeriodCloseTaxClassificationsWire,periodCloseTaxClassificationState} from './period-close-tax-classifications-contract.ts';
import {parsePeriodCloseOwnerMatchingView} from './period-close-owner-matching-view.ts';
import {parsePeriodCloseCustodyReviewView,periodCloseCustodyControl} from './period-close-custody-review-view.ts';
import {parsePeriodCloseOwnerOwnershipWire} from './period-close-owner-ownership-contract.ts';
import {parseDocumentDuplicateReviewRegister} from './period-close-document-review-contract.ts';
import {parsePeriodCloseDocumentDuplicatesWire} from './period-close-document-duplicates-contract.ts';
import {parseDuplicateReviewRegister} from './period-close-duplicate-review-contract.ts';
import {parsePeriodCloseCostDuplicatesWire} from './period-close-cost-duplicates-contract.ts';
import {parsePeriodCloseSuspenseInventoryWire} from './period-close-suspense-contract.ts';
import {parseCloseCostReviewRegister} from './period-close-cost-review-contract.ts';
import {mergePeriodCloseDisclosures} from './period-close-disclosure.ts';
import {periodCloseKnownExceptions} from './period-close-known-exceptions.ts';
import {parsePeriodCloseCostInventoryWire} from './period-close-cost-contract.ts';
import {parseUnclassifiedTrialBalanceV16} from './unclassified-report-contract.ts';
import {checkClosingSuspense} from './period-close-suspense-contract.ts';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerMoneyTrialBalanceV14} from './owner-money-report-contract.ts';
import {parseCloseBalanceReviews} from './period-close-balance-review-contract.ts';
import {parsePeriodCloseOutstandingInventory} from './period-close-outstanding-contract.ts';
import {closeWorkDisclosureForReview,parseCloseWorkDisclosures} from './period-close-work-disclosure-contract.ts';
import {parsePeriodCloseWorkflowInventory} from './period-close-workflow-contract.ts';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseInvoiceSetupPeriod} from './invoice-setup-contract.ts';
import {parsePeriodCloseBalanceControlsView} from './period-close-balance-contract.ts';
import {parsePeriodClosePhysicalCountsView} from './period-close-saved-count-contract.ts';
import {parseFictionalTrialBalanceV12} from './opening-posted-report-contract.ts';
import {parseFeeTrialBalanceV13} from './fee-report-contract.ts';
export const periodCloseControlLabels={openings:'Opening balances',receivables:'Unpaid invoices',customer_funds:'Customer funds',money_movements:'Money movements',supplier_payables:'Supplier balances',debt_and_other_liabilities:'Loans and other obligations',tax_classification:'Tax review',assets_and_prepaids:'Assets and prepaid costs',cash_and_checks:'Cash and checks',transit:'Transfers in transit',owner_custody:'Business funds held by you',reconciliations:'Statement reconciliation',outstanding_items:'Outstanding items',source_inventory:'Complete source review'} as const;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_WORKSPACE_REVIEW_REQUIRED');}
export function parsePeriodCloseOwnerWorkspace(value:unknown,businessId:string,requestedOn:string,feeReports=false,ownerMoneyReports:boolean|'actualReturn'=false,costSourcesRequired=false,costReviewsRequired=false,sourceChecks:Readonly<{taxClassifications?:boolean;ownerPersonalBoundaries?:boolean;ownerMatching?:boolean;ownerBalances?:boolean;custodyReviews?:boolean;orderedCustodyReviews?:boolean;ownership?:boolean;suspense?:boolean;costDuplicates?:boolean;duplicateReviews?:boolean;cancelledCosts?:boolean;documentDuplicates?:boolean;documentReviews?:boolean}>={}){
 require(customerUuid(businessId)&&customerDate(requestedOn));
 require(!sourceChecks.ownerPersonalBoundaries||sourceChecks.ownerMatching&&sourceChecks.ownership);
 require(!sourceChecks.ownerMatching||sourceChecks.ownership);
 require(!sourceChecks.ownerBalances||ownerMoneyReports==='actualReturn');
 require(!sourceChecks.custodyReviews||sourceChecks.ownership&&ownerMoneyReports==='actualReturn');
 require(!sourceChecks.orderedCustodyReviews||sourceChecks.custodyReviews);
 let taxWire:unknown;const hasTax=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'taxClassifications');
 if(hasTax){const {taxClassifications,...prior}=value as Record<string,unknown>;taxWire=taxClassifications;value=prior;}
 require(!hasTax||sourceChecks.taxClassifications===true);require(!sourceChecks.taxClassifications||hasTax||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let ownerMatchingWire:unknown;const hasOwnerMatching=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'ownerMatching');
 if(hasOwnerMatching){const {ownerMatching,...prior}=value as Record<string,unknown>;ownerMatchingWire=ownerMatching;value=prior;}
 require(!hasOwnerMatching||sourceChecks.ownerMatching===true);require(!sourceChecks.ownerMatching||hasOwnerMatching||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let custodyWire:unknown;const hasCustody=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'custodyReviews');
 if(hasCustody){const {custodyReviews,...prior}=value as Record<string,unknown>;custodyWire=custodyReviews;value=prior;}
 require(!hasCustody||sourceChecks.custodyReviews===true);require(!sourceChecks.custodyReviews||hasCustody||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let ownershipWire:unknown;const hasOwnership=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'ownership');
 if(hasOwnership){const {ownership,...prior}=value as Record<string,unknown>;ownershipWire=ownership;value=prior;}
 require(!hasOwnership||sourceChecks.ownership===true);require(!sourceChecks.ownership||hasOwnership||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let documentReviewWire:unknown;const hasDocumentReviews=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'documentReviews');
 if(hasDocumentReviews){const {documentReviews,...prior}=value as Record<string,unknown>;documentReviewWire=documentReviews;value=prior;}
 require(!hasDocumentReviews||sourceChecks.documentReviews===true);require(!sourceChecks.documentReviews||hasDocumentReviews||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let documentWire:unknown;const hasDocuments=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'documentDuplicates');
 if(hasDocuments){const {documentDuplicates,...prior}=value as Record<string,unknown>;documentWire=documentDuplicates;value=prior;}
 require(!hasDocuments||sourceChecks.documentDuplicates===true);require(!sourceChecks.documentDuplicates||hasDocuments||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let duplicateReviewWire:unknown;const hasDuplicateReviews=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'duplicateReviews');
 if(hasDuplicateReviews){const {duplicateReviews,...prior}=value as Record<string,unknown>;duplicateReviewWire=duplicateReviews;value=prior;}
 require(!sourceChecks.duplicateReviews||hasDuplicateReviews||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let costDuplicateWire:unknown;const hasCostDuplicates=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'costDuplicates');
 if(hasCostDuplicates){const {costDuplicates,...prior}=value as Record<string,unknown>;costDuplicateWire=costDuplicates;value=prior;}
 require(!sourceChecks.costDuplicates||hasCostDuplicates||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let suspenseWire:unknown;const hasSuspense=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'suspense');
 if(hasSuspense){const {suspense,...prior}=value as Record<string,unknown>;suspenseWire=suspense;value=prior;}
 require(!sourceChecks.suspense||hasSuspense||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 let costReviewWire:unknown;const hasCostReviews=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'costReviews');
 if(hasCostReviews){const {costReviews,...prior}=value as Record<string,unknown>;costReviewWire=costReviews;value=prior;}
 let costWire:unknown;const hasCosts=value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.hasOwn(value,'costs');
 require(!costSourcesRequired||hasCosts||value!==null&&typeof value==='object'&&'state' in value&&value.state==='needs_period');
 if(hasCosts){const {costs,...prior}=value as Record<string,unknown>;costWire=costs;value=prior;}
 require(!costReviewsRequired||hasCostReviews||value!==null&&typeof value==='object'&&'state'in value&&value.state==='needs_period');
 if(!hasTax&&!hasOwnerMatching&&!hasOwnership&&!hasDocumentReviews&&!hasDocuments&&!hasDuplicateReviews&&!hasCostDuplicates&&!hasSuspense&&!hasCosts&&!hasCostReviews&&exact(value,['state','businessId','requestedOn'])&&value.state==='needs_period'&&value.businessId===businessId&&value.requestedOn===requestedOn)return Object.freeze({state:'needs_period' as const,businessId,requestedOn});
 require((exact(value,['state','businessId','requestedOn','period','balances','physicalCounts','review','lockPerformed','completeBooks'])||exact(value,['state','businessId','requestedOn','period','balances','physicalCounts','workflow','review','lockPerformed','completeBooks'])||exact(value,['state','businessId','requestedOn','period','balances','physicalCounts','workflow','workDisclosures','outstanding','balanceReviews','review','lockPerformed','completeBooks']))&&value.state==='review'&&value.businessId===businessId&&value.requestedOn===requestedOn&&value.lockPerformed===false&&value.completeBooks===false);
 const p=parseInvoiceSetupPeriod(value.period,'current');require((p.state==='open'||p.state==='locked')&&typeof p.generation==='string'&&p.startsOn<=requestedOn&&requestedOn<=p.throughOn);
 const taxClassifications=hasTax?parsePeriodCloseTaxClassificationsWire(taxWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone}):null;
 const custodyReviews=hasCustody?parsePeriodCloseCustodyReviewView(custodyWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone}):null;
 require(!custodyReviews||custodyReviews.profile===(sourceChecks.orderedCustodyReviews?'crest.period-close-custody-reviews.v2':'crest.period-close-custody-reviews.v1'));
 const ownership=hasOwnership?parsePeriodCloseOwnerOwnershipWire(ownershipWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone}):null;
 const ownerMatching=hasOwnerMatching?parsePeriodCloseOwnerMatchingView(ownerMatchingWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone},sourceChecks.ownerPersonalBoundaries?ownership??undefined:undefined):null;
 const suspense=hasSuspense?parsePeriodCloseSuspenseInventoryWire(suspenseWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone}):null;
 const costs=hasCosts?parsePeriodCloseCostInventoryWire(costWire,{businessId,periodId:p.id,generation:p.generation,state:p.state,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,openingBoundary:p.openingBoundary}):null;
 require(!sourceChecks.cancelledCosts||costs?.profile==='crest.period-close-cost-inventory.v3');
 require(costs?.profile!=='crest.period-close-cost-inventory.v3'||sourceChecks.cancelledCosts===true);
 require((!hasCostReviews&&!hasCostDuplicates)||costs!==null);
 const costDuplicates=hasCostDuplicates&&costs?parsePeriodCloseCostDuplicatesWire(costDuplicateWire,costs):null;
 require(!hasDocuments||costs!==null&&costDuplicates!==null);const documentDuplicates=hasDocuments&&costs&&costDuplicates?parsePeriodCloseDocumentDuplicatesWire(documentWire,costs,costDuplicates):null;
 require(!hasDocumentReviews||documentDuplicates!==null);const documentReviews=hasDocumentReviews&&documentDuplicates?parseDocumentDuplicateReviewRegister(documentReviewWire,documentDuplicates):null;
 require(!hasDuplicateReviews||costDuplicates!==null);const duplicateReviews=hasDuplicateReviews&&costDuplicates?parseDuplicateReviewRegister(duplicateReviewWire,costDuplicates):null;
 require(!hasCostReviews||costs!==null);const costReviews=hasCostReviews&&costs?parseCloseCostReviewRegister(costReviewWire,costs):null;
 const balances=parsePeriodCloseBalanceControlsView(value.balances,{businessId,periodId:p.id,generation:p.generation,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,state:p.state});
 const classified=balances.profile==='crest.period-close-balance-control-inventory.v4';
 require((classified||balances.profile==='crest.period-close-balance-control-inventory.v3')===(sourceChecks.ownerBalances===true));
 if(suspense)require(suspense.typedResolutionSupported===classified);
 const custodyControl=custodyReviews&&ownership?periodCloseCustodyControl(custodyReviews,balances,ownership):null;
 const workflow=Object.hasOwn(value,'workflow')&&value.workflow!==null?parsePeriodCloseWorkflowInventory(value.workflow,{businessId,periodId:p.id,generation:p.generation,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,state:p.state}):null;
 const workDisclosures=Object.hasOwn(value,'workDisclosures')&&value.workDisclosures!==null&&workflow?parseCloseWorkDisclosures(value.workDisclosures,workflow):null;
 require(!Object.hasOwn(value,'workDisclosures')||workflow!==null&&workDisclosures!==null);
 const balanceReviews=Object.hasOwn(value,'balanceReviews')?parseCloseBalanceReviews(value.balanceReviews,balances):null;
 const outstanding=Object.hasOwn(value,'outstanding')?parsePeriodCloseOutstandingInventory(value.outstanding,{businessId,periodId:p.id,generation:p.generation,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,state:p.state}):null;
 const physicalCounts=parsePeriodClosePhysicalCountsView(value.physicalCounts,balances),review=value.review;
 require(review&&typeof review==='object'&&!Array.isArray(review));const r=review as Record<string,unknown>;
 require(r.lockAuthorized===false&&r.lockPerformed===false&&r.completeBooks===false);
 let checks:Readonly<{requirement:keyof typeof periodCloseControlLabels;state:'verified'|'needs_review'|'unavailable'}>[]=[];
 if(r.state==='period_in_progress'){
  require((exact(r,['state','businessId','requestedOn','today','period','workflow','reconciliations','balances','physicalCounts','lockAuthorized','lockPerformed','completeBooks'])||exact(r,['state','businessId','requestedOn','today','period','workflow','reconciliations','balances','physicalCounts','workDisclosures','outstanding','balanceReviews','lockAuthorized','lockPerformed','completeBooks']))&&r.businessId===businessId&&r.requestedOn===requestedOn&&customerDate(r.today)&&r.today<=p.throughOn);
  require(Object.hasOwn(r,'balanceReviews')===(balanceReviews!==null)&&(!balanceReviews||JSON.stringify(r.balanceReviews)===JSON.stringify(balanceReviews)));
  require(Object.hasOwn(r,'outstanding')===(outstanding!==null)&&(!outstanding||JSON.stringify(r.outstanding)===JSON.stringify(outstanding)));
  require(Object.hasOwn(r,'workDisclosures')===(workDisclosures!==null)&&(!workDisclosures||JSON.stringify(parseCloseWorkDisclosures(r.workDisclosures,workflow!))===JSON.stringify(workDisclosures)));
 }else{
  require(exact(r,['profile','basis','kind','state','blockers','reportSha256','lockAuthorized','lockPerformed','completeBooks','reviewSha256'])&&r.profile==='crest.period-close-review.v1'&&r.state==='needs_review'&&(r.kind==='clean'||r.kind==='qualified'));
  const b=r.basis;require(exact(b,['schemaVersion','businessId','period','sourceSha256','report','checks','exceptionsComplete','exceptions','disclosure'])&&b.schemaVersion===1&&b.businessId===businessId&&b.exceptionsComplete===false&&Array.isArray(b.checks)&&b.checks.length===Object.keys(periodCloseControlLabels).length);
  if(taxClassifications||ownerMatching||ownership||costs||suspense||costDuplicates||documentDuplicates){
   const expected=new Map(periodCloseKnownExceptions(workflow,costs,suspense,costDuplicates,duplicateReviews,documentDuplicates,documentReviews,ownership,ownerMatching,taxClassifications).map(row=>[row.id,row]));require(Array.isArray(b.exceptions)&&b.exceptions.length===expected.size);
   for(const row of b.exceptions){require(exact(row,['id','kind','description','evidence'])&&typeof row.id==='string');const original=expected.get(row.id);require(original&&row.kind===original.kind&&row.description===original.description&&exact(row.evidence,['reference','sha256'])&&row.evidence.reference===original.evidence.reference&&row.evidence.sha256===original.evidence.sha256);expected.delete(row.id);}require(expected.size===0);
  }
  const expectedDisclosure=mergePeriodCloseDisclosures(workDisclosures&&workflow?closeWorkDisclosureForReview(workflow,workDisclosures):null,costReviews,b.sourceSha256 as string);
  require(JSON.stringify(b.disclosure)===JSON.stringify(expectedDisclosure));
  require(exact(b.period,['id','businessId','startsOn','throughOn','timeZone','openingBoundary','state','generation'])&&b.period.id===p.id&&b.period.businessId===businessId&&b.period.generation===p.generation&&b.period.startsOn===p.startsOn&&b.period.throughOn===p.throughOn&&b.period.timeZone===p.timeZone&&b.period.state===p.state);
  require(b.report&&typeof b.report==='object'&&!Array.isArray(b.report));const report=b.report as Record<string,unknown>;
  require(exact(report.refundDue,['count','totalCents','rows','truncated'])&&typeof report.refundDue.truncated==='boolean');
  const {truncated,...refundDue}=report.refundDue;const checkedReport=(suspense?.typedResolutionSupported?parseUnclassifiedTrialBalanceV16:ownerMoneyReports==='actualReturn'?parseOwnerActualReturnTrialBalanceV15:ownerMoneyReports?parseOwnerMoneyTrialBalanceV14:feeReports?parseFeeTrialBalanceV13:parseFictionalTrialBalanceV12)({...report,refundDue},businessId,p.throughOn);require(truncated===checkedReport.refundDue.truncated);
  checkClosingSuspense(suspense,checkedReport);
  const seen=new Set<string>();checks=b.checks.map(row=>{require(exact(row,['requirement','state','evidence'])&&typeof row.requirement==='string'&&Object.hasOwn(periodCloseControlLabels,row.requirement)&&!seen.has(row.requirement)&&(row.state==='verified'||row.state==='needs_review'||row.state==='unavailable'));seen.add(row.requirement);return Object.freeze({requirement:row.requirement as keyof typeof periodCloseControlLabels,state:row.state});});
 }
 const taxClassificationControl=taxClassifications?Object.freeze({state:periodCloseTaxClassificationState(taxClassifications,balanceReviews?.groups.find(g=>g.requirement==='tax_classification')?.state??balances.groups.find(g=>g.requirement==='tax_classification')?.state??'unavailable'),balanceState:balanceReviews?.groups.find(g=>g.requirement==='tax_classification')?.state??balances.groups.find(g=>g.requirement==='tax_classification')?.state??'unavailable',asOfOn:taxClassifications.asOfOn,exceptions:periodCloseKnownExceptions(null,null,null,null,null,null,null,null,null,taxClassifications),exceptionResolutionAvailable:false as const,completeMonthEnd:false as const,lockAuthorized:false as const}):null;
 if(taxClassifications&&r.state!=='period_in_progress'){const group=balances.groups.find(g=>g.requirement==='tax_classification');require(group&&checks.find(row=>row.requirement==='tax_classification')?.state===periodCloseTaxClassificationState(taxClassifications,balanceReviews?.groups.find(g=>g.requirement==='tax_classification')?.state??group.state));}
 if(ownerMatching&&r.state!=='period_in_progress')require(checks.find(row=>row.requirement==='money_movements')?.state===(ownerMatching.recordedMatchingReviewed?'verified':'needs_review'));
 if(custodyControl&&r.state!=='period_in_progress')require(checks.find(row=>row.requirement==='owner_custody')?.state===custodyControl.state);
 return Object.freeze({state:'review' as const,businessId,requestedOn,period:Object.freeze({...p,state:p.state,generation:p.generation}),balances,physicalCounts,workflow,...(taxClassifications?{taxClassifications,taxClassificationControl}:{}),...(ownerMatching?{ownerMatching}:{}),...(custodyReviews?{custodyReviews,custodyControl}:{}),...(ownership?{ownership}:{}),...(duplicateReviews?{duplicateReviews}:{}),...(documentDuplicates?{documentDuplicates}:{}),...(documentReviews?{documentReviews}:{}),...(costDuplicates?{costDuplicates}:{}),...(suspense?{suspense}:{}),...(costs?{costs}:{}),...(costReviews?{costReviews}:{}),workDisclosures,outstanding,balanceReviews,checks:Object.freeze(checks),periodInProgress:r.state==='period_in_progress',lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
}
export type PeriodCloseOwnerWorkspace=ReturnType<typeof parsePeriodCloseOwnerWorkspace>;
