import {parsePeriodCloseTaxClassifications} from './period-close-tax-classifications.ts';
import {periodCloseTaxClassificationState} from './period-close-tax-classifications-contract.ts';
import {parsePeriodCloseOwnerMatchingView} from './period-close-owner-matching-view.ts';
import {parsePeriodCloseCustodyReviewView,periodCloseCustodyControl} from './period-close-custody-review-view.ts';
import {parsePeriodCloseOwnerOwnership} from './period-close-owner-ownership-inventory.ts';
import {verifyDocumentDuplicateReviewRegister} from './period-close-document-review-command.ts';
import {parsePeriodCloseDocumentDuplicates} from './period-close-document-duplicates.ts';
import {verifyDuplicateReviewRegister} from './period-close-duplicate-review-command.ts';
import {parsePeriodCloseCostDuplicates} from './period-close-cost-duplicates.ts';
import {parsePeriodCloseSuspenseInventory} from './period-close-suspense-inventory.ts';
import {verifyCloseCostReviewRegister} from './period-close-cost-review-command.ts';
import {mergePeriodCloseDisclosures} from './period-close-disclosure.ts';
import {periodCloseKnownExceptions} from './period-close-known-exceptions.ts';
import {parsePeriodCloseCostInventory} from './period-close-cost-inventory.ts';
import {parsePeriodCloseOutstandingInventory} from './period-close-outstanding-contract.ts';
import {parseCloseBalanceReviews} from './period-close-balance-review-contract.ts';
import {parseCloseWorkDisclosures,closeWorkDisclosureForReview} from './period-close-work-disclosure-contract.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {customerDate,customerUuid} from '../customer/customer-contract.ts';
import {parseInvoiceSetupRead} from './invoice-setup-contract.ts';
import {readOpeningJournalStatus} from './opening-journal-command.ts';
import {parseFictionalTrialBalanceV12} from './opening-posted-report-contract.ts';
import {parseFeeTrialBalanceV13} from './fee-report-contract.ts';
import {parseUnclassifiedTrialBalanceV16} from './unclassified-report-contract.ts';
import {checkClosingSuspense} from './period-close-suspense-contract.ts';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerMoneyTrialBalanceV14} from './owner-money-report-contract.ts';
import {preparePeriodCloseReview} from './period-close-review.ts';
import {parsePeriodCloseWorkflowInventory} from './period-close-workflow-contract.ts';
import {parsePeriodCloseReconciliationInventory} from './period-close-reconciliation-contract.ts';
import {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
import {parsePeriodClosePhysicalCounts} from './period-close-saved-count-contract.ts';

type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// Run inside the existing acknowledged finance transaction. The first registered
// status routine takes the finance fence, so period, opening and report reads
// remain coherent. Unsupported close sources are unavailable, never empty/zero.
export async function readPeriodCloseWorkspace(query:Query,args:unknown[],businessId:string,requestedOn:string,readWorkflow?:Readonly<{taxClassifications?:(periodId:string,generation:string)=>Promise<unknown>;ownerPersonalBoundaries?:boolean;ownerMatching?:(periodId:string,generation:string)=>Promise<unknown>;custodyReviews?:(periodId:string,generation:string)=>Promise<unknown>;ownership?:(periodId:string,generation:string)=>Promise<unknown>;documentReviews?:(periodId:string,generation:string)=>Promise<unknown>;documentDuplicates?:(periodId:string,generation:string)=>Promise<unknown>;capture?:(periodId:string,generation:string)=>Promise<unknown>;suspense?:(periodId:string,generation:string)=>Promise<unknown>;costs?:(periodId:string,generation:string)=>Promise<unknown>;duplicateReviews?:(periodId:string,generation:string)=>Promise<unknown>;costDuplicates?:(periodId:string,generation:string)=>Promise<unknown>;costReviews?:(periodId:string,generation:string)=>Promise<unknown>;reconciliations?:(periodId:string,generation:string)=>Promise<unknown>;balances?:(periodId:string,generation:string)=>Promise<unknown>;physicalCounts?:(periodId:string,generation:string)=>Promise<unknown>;balanceReviews?:(periodId:string,generation:string)=>Promise<unknown>;outstanding?:(periodId:string,generation:string)=>Promise<unknown>;disclosures?:(periodId:string,generation:string)=>Promise<unknown>}>,feeReports=false,ownerMoneyReports:boolean|'actualReturn'=false){
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId)||!customerDate(requestedOn))throw Error('PERIOD_CLOSE_REVIEW_REQUIRED');
 let reconciliationWire:unknown,balanceWire:unknown,physicalCountWire:unknown,costWire:unknown,suspenseWire:unknown,ownershipWire:unknown,custodyWire:unknown,ownerMatchingWire:unknown,taxWire:unknown;
 if(readWorkflow?.ownerPersonalBoundaries&&(!readWorkflow.ownerMatching||!readWorkflow.ownership))throw Error('PERIOD_CLOSE_OWNER_MATCHING_REQUIRED');
 if(readWorkflow?.ownerMatching&&!readWorkflow.ownership)throw Error('PERIOD_CLOSE_OWNER_MATCHING_REQUIRED');
 if(readWorkflow?.custodyReviews&&(!readWorkflow.ownership||!readWorkflow.balances))throw Error('PERIOD_CLOSE_CUSTODY_REVIEW_REQUIRED');
 if(readWorkflow?.physicalCounts&&!readWorkflow.balances)throw Error('PERIOD_CLOSE_BALANCE_REVIEW_REQUIRED');
 if(readWorkflow?.taxClassifications||readWorkflow?.ownerMatching||readWorkflow?.custodyReviews||readWorkflow?.ownership||readWorkflow?.suspense||readWorkflow?.costs||readWorkflow?.reconciliations||readWorkflow?.balances||readWorkflow?.physicalCounts){
  const before=parseInvoiceSetupRead(await query('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',[...args,requestedOn]),businessId,requestedOn);
  if(!before.period)return Object.freeze({state:'needs_period' as const,businessId,requestedOn});
  if(typeof before.period.generation!=='string')throw Error('PERIOD_CLOSE_REVIEW_REQUIRED');
  // This collector takes UPDATE first, before the shared-only status reader.
  // It rechecks the selected period generation after acquiring that fence.
  if(readWorkflow.taxClassifications)taxWire=await readWorkflow.taxClassifications(before.period.id,before.period.generation);
  if(readWorkflow.ownerMatching)ownerMatchingWire=await readWorkflow.ownerMatching(before.period.id,before.period.generation);
  if(readWorkflow.custodyReviews)custodyWire=await readWorkflow.custodyReviews(before.period.id,before.period.generation);
  if(readWorkflow.ownership)ownershipWire=await readWorkflow.ownership(before.period.id,before.period.generation);
  if(readWorkflow.suspense)suspenseWire=await readWorkflow.suspense(before.period.id,before.period.generation);
  if(readWorkflow.costs)costWire=await readWorkflow.costs(before.period.id,before.period.generation);
  if(readWorkflow.reconciliations)reconciliationWire=await readWorkflow.reconciliations(before.period.id,before.period.generation);
  if(readWorkflow.balances)balanceWire=await readWorkflow.balances(before.period.id,before.period.generation);
  if(readWorkflow.physicalCounts)physicalCountWire=await readWorkflow.physicalCounts(before.period.id,before.period.generation);
 }
 const opening=await readOpeningJournalStatus(query,args,businessId);
 const setup=parseInvoiceSetupRead(await query('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',[...args,requestedOn]),businessId,requestedOn);
 const period=setup.period;
 if(!period)return Object.freeze({state:'needs_period' as const,businessId,requestedOn});
 const state=period.state,generation=period.generation;
 if((state!=='open'&&state!=='locked')||typeof generation!=='string')throw Error('PERIOD_CLOSE_REVIEW_REQUIRED');
 const binding={businessId,periodId:period.id,generation,startsOn:period.startsOn,throughOn:period.throughOn,timeZone:period.timeZone,state} as const;
 if((readWorkflow?.costReviews||readWorkflow?.costDuplicates)&&!readWorkflow.costs)throw Error('CLOSE_COST_REVIEW_REQUIRED');
 const taxClassifications=readWorkflow?.taxClassifications?parsePeriodCloseTaxClassifications(taxWire,binding):null;
 const custodyReviews=readWorkflow?.custodyReviews?parsePeriodCloseCustodyReviewView(custodyWire,binding):null;
 const ownership=readWorkflow?.ownership?parsePeriodCloseOwnerOwnership(ownershipWire,binding):null;
 const ownerMatching=readWorkflow?.ownerMatching?parsePeriodCloseOwnerMatchingView(ownerMatchingWire,binding,readWorkflow.ownerPersonalBoundaries?ownership??undefined:undefined):null;
 const suspense=readWorkflow?.suspense?parsePeriodCloseSuspenseInventory(suspenseWire,binding):null;
 const costs=readWorkflow?.costs?parsePeriodCloseCostInventory(costWire,{...binding,openingBoundary:period.openingBoundary}):null;
 const costDuplicates=readWorkflow?.costDuplicates&&costs?parsePeriodCloseCostDuplicates(await readWorkflow.costDuplicates(period.id,generation),costs):null;
 if(readWorkflow?.duplicateReviews&&!costDuplicates)throw Error('CLOSE_DUPLICATE_REVIEW_REQUIRED');
 const documentDuplicates=readWorkflow?.documentDuplicates&&costs&&costDuplicates?parsePeriodCloseDocumentDuplicates(await readWorkflow.documentDuplicates(period.id,generation),costs,costDuplicates):null;
 if(readWorkflow?.documentDuplicates&&!documentDuplicates)throw Error('CLOSE_DOCUMENT_DUPLICATES_REQUIRED');
 const documentReviews=readWorkflow?.documentReviews&&documentDuplicates?verifyDocumentDuplicateReviewRegister(await readWorkflow.documentReviews(period.id,generation),documentDuplicates):null;
 if(readWorkflow?.documentReviews&&!documentReviews)throw Error('CLOSE_DOCUMENT_REVIEW_REQUIRED');
 const duplicateReviews=readWorkflow?.duplicateReviews&&costDuplicates?verifyDuplicateReviewRegister(await readWorkflow.duplicateReviews(period.id,generation),costDuplicates):null;
 const costReviews=readWorkflow?.costReviews&&costs?verifyCloseCostReviewRegister(await readWorkflow.costReviews(period.id,generation),costs):null;
 const workflow=readWorkflow?.capture?parsePeriodCloseWorkflowInventory(await readWorkflow.capture(period.id,generation),binding):null;
 const reconciliations=readWorkflow?.reconciliations?parsePeriodCloseReconciliationInventory(reconciliationWire,binding):null;
 const balances=readWorkflow?.balances?parsePeriodCloseBalanceControls(balanceWire,binding):null;
 const custodyControl=custodyReviews&&balances&&ownership?periodCloseCustodyControl(custodyReviews,balances,ownership):null;
 const physicalCounts=readWorkflow?.physicalCounts&&balances?parsePeriodClosePhysicalCounts(physicalCountWire,balances):null;
 const balanceReviews=readWorkflow?.balanceReviews&&balances?parseCloseBalanceReviews(await readWorkflow.balanceReviews(period.id,generation),balances):null;
 const outstanding=readWorkflow?.outstanding?parsePeriodCloseOutstandingInventory(await readWorkflow.outstanding(period.id,generation),binding):null;
 if(outstanding?.reconciliationSourceSha256!==undefined&&outstanding.reconciliationSourceSha256!==reconciliations?.sourceSha256)throw Error('PERIOD_CLOSE_OUTSTANDING_REVIEW_REQUIRED');
 const workDisclosures=readWorkflow?.disclosures&&workflow?parseCloseWorkDisclosures(await readWorkflow.disclosures(period.id,generation),workflow):null;
 // The final day must have elapsed in the stored business zone. Do not query a
 // future trial balance or present today's known work as complete month-end facts.
 if(period.throughOn>=setup.today)return Object.freeze({state:'period_in_progress' as const,businessId,requestedOn,today:setup.today,period:Object.freeze({...period,state,generation}),workflow,reconciliations,balances,physicalCounts,...(workDisclosures?{workDisclosures}:{}),...(outstanding?{outstanding}:{}),...(balanceReviews?{balanceReviews}:{}),lockAuthorized:false as const,lockPerformed:false as const,completeBooks:false as const});
 const typedSuspense=suspense?.typedResolutionSupported===true;
 const wire=await query('SELECT crest_commands.'+(typedSuspense?'read_fictional_trial_balance_v16':ownerMoneyReports==='actualReturn'?'read_fictional_trial_balance_v15':ownerMoneyReports?'read_fictional_trial_balance_v14':feeReports?'read_fictional_trial_balance_v13':'read_fictional_trial_balance_v12')+'('+authority+',$9::date) AS result',[...args,period.throughOn]);
 const report=(typedSuspense?parseUnclassifiedTrialBalanceV16:ownerMoneyReports==='actualReturn'?parseOwnerActualReturnTrialBalanceV15:ownerMoneyReports?parseOwnerMoneyTrialBalanceV14:feeReports?parseFeeTrialBalanceV13:parseFictionalTrialBalanceV12)(wire,businessId,period.throughOn);
 checkClosingSuspense(suspense,report);
 const reportContent=Object.fromEntries(Object.entries(report).filter(([key])=>key!=='observedAt'));
 const balanceContent=balances?Object.fromEntries(Object.entries(balances).filter(([key])=>key!=='observedBusinessOn')):null;
 const sourceSha256=createHash('sha256').update(JSON.stringify({opening,period,report:reportContent,workflow,reconciliations,balances:balanceContent,physicalCounts,...(taxClassifications?{taxClassifications}:{}),...(ownerMatching?{ownerMatching}:{}),...(custodyReviews?{custodyReviews}:{}),...(ownership?{ownership}:{}),...(suspense?{suspense}:{}),...(costs?{costs}:{}),...(costReviews?{costReviews}:{}),...(costDuplicates?{costDuplicates}:{}),...(duplicateReviews?{duplicateReviews}:{}),...(documentDuplicates?{documentDuplicates}:{}),...(documentReviews?{documentReviews}:{}),...(workDisclosures?{workDisclosures}:{}),...(outstanding?{outstanding}:{}),...(balanceReviews?{balanceReviews}:{})})).digest('hex');
 const evidence={reference:'Recorded ledger controls through '+period.throughOn,sha256:sourceSha256};
 const openingVerified=opening.state==='recorded'&&opening.receipt.cutoverOn<=period.startsOn&&opening.receipt.timeZone===period.timeZone&&(!period.openingBoundary||opening.receipt.cutoverOn===period.startsOn);
 return preparePeriodCloseReview({period:{id:period.id,businessId,startsOn:period.startsOn,throughOn:period.throughOn,timeZone:period.timeZone,openingBoundary:period.openingBoundary,state,generation},trialBalance:wire,sourceSha256,
  checks:[{requirement:'openings',state:openingVerified?'verified':'needs_review',evidence},
   ...(['receivables','customer_funds','money_movements','supplier_payables'] as const).map(requirement=>({requirement,state:requirement==='money_movements'&&ownerMatching&&!ownerMatching.recordedMatchingReviewed?'needs_review':'verified',evidence})),
   ...(reconciliations?[{requirement:'reconciliations',state:reconciliations.coverageComplete&&reconciliations.periodEndEvidenceComplete?'verified':'needs_review',evidence}]:[]),
   ...(outstanding?[{requirement:'outstanding_items',state:outstanding.reviewComplete?'verified':'needs_review',evidence}]:[]),
   ...(balances?balances.groups.map(group=>({requirement:group.requirement,state:group.requirement==='tax_classification'&&taxClassifications?periodCloseTaxClassificationState(taxClassifications,balanceReviews?.groups.find(r=>r.requirement===group.requirement)?.state??group.state):group.requirement==='owner_custody'&&custodyControl?custodyControl.state:group.requirement==='cash_and_checks'&&group.unavailableIds.length===0&&group.mismatchedIds.length===0&&physicalCounts?.physicalEvidenceReviewed?'verified':balanceReviews?.groups.find(r=>r.requirement===group.requirement)?.state??group.state,evidence})):[])],
  exceptionsComplete:false,exceptions:periodCloseKnownExceptions(workflow,costs,suspense,costDuplicates,duplicateReviews,documentDuplicates,documentReviews,ownership,ownerMatching,taxClassifications),disclosure:mergePeriodCloseDisclosures(workDisclosures&&workflow?closeWorkDisclosureForReview(workflow,workDisclosures):null,costReviews,sourceSha256),
 },businessId,period.id,generation,feeReports,ownerMoneyReports);
}
