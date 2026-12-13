import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {parsePeriodCloseCostInventoryWire} from './period-close-cost-contract.ts';
import {closeCostReviewItems} from './period-close-cost-review-contract.ts';
import {parsePeriodCloseCostDuplicatesWire} from './period-close-cost-duplicates-contract.ts';
import {parsePeriodCloseDocumentDuplicatesWire} from './period-close-document-duplicates-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];type ObjectRow=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_REVIEW_HISTORY_REQUIRED');}
function object(value:unknown):ObjectRow{require(value&&typeof value==='object'&&!Array.isArray(value));return value as ObjectRow;}
function rows(value:unknown){require(Array.isArray(value));return value.map(object);}
const key=(kind:unknown,id:unknown)=>JSON.stringify([kind,id]);
type ReviewSpec=Readonly<{name:string;command:string;items:ReadonlyMap<string,unknown>;hashField:string;hash:unknown}>;
// Supplied-record consistency helpers, never authorization capabilities.
export function indexClosingReviewOriginals(snapshot:ObjectRow,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(customerInstant(closedAt));
 const latest=new Map<string,ObjectRow>();
 for(const op of operations.values()){
  if(!['finance.close_cost_review.save','finance.close_work_review.save','finance.close_duplicate_review.save','finance.close_document_duplicate_review.save'].includes(op.command_type??''))continue;
  require(op.business_id===snapshot.businessId&&op.state==='committed'&&customerInstant(op.committed_at)&&typeof op.result==='string');if(op.committed_at>closedAt)continue;
  const r=object(parseRecoveryJson(op.result));if(r.periodId!==snapshot.periodId)continue;require(r.businessId===snapshot.businessId&&r.operationId===op.operation_id&&customerVersion(r.reviewSequence));
  const id=key(op.command_type,key(r.itemKind??null,r.itemId??r.groupId)),prior=latest.get(id);if(!prior||BigInt(r.reviewSequence as string)>BigInt(prior.reviewSequence as string))latest.set(id,r);
 }
 return latest;
}
export function verifyClosingReviewProjection(spec:ReviewSpec,projectedRows:readonly ObjectRow[],latest:ReadonlyMap<string,ObjectRow>,generation:unknown){
 require(['costReviews','workDisclosures','balanceReviews','duplicateReviews','documentReviews'].includes(spec.name));
 require(projectedRows.length===spec.items.size);const seen=new Set<string>();let selected=0;
 for(const row of projectedRows){
  const itemKey=key(spec.name==='balanceReviews'?'balance_account':row.itemKind??null,row.itemId??row.accountId??row.groupId),item=spec.items.get(itemKey);require(item&&!seen.has(itemKey));seen.add(itemKey);
  const original=latest.get(key(spec.command,itemKey)),current=Boolean(original&&original.periodGeneration===generation&&original[spec.hashField]===spec.hash&&isDeepStrictEqual(original[spec.name==='duplicateReviews'||spec.name==='documentReviews'?'group':'item'],item));
  require(row.reviewOperationId===(original?.operationId??null)&&row.reviewSequence===(original?.reviewSequence??'0')&&row.decision===(original?.decision??null)&&row.sourceCurrent===current);
  if(spec.name==='costReviews')require(row.reviewGeneration===(original?.periodGeneration??null)&&row.reviewSourceSha256===(original?.sourceSha256??null)&&row.reviewItemOperationId===(original?object(original.item).operationId:null));
  if(spec.name==='duplicateReviews'||spec.name==='documentReviews')require(row.reviewGeneration===(original?.periodGeneration??null)&&row.reviewProjectionSourceSha256===(original?.projectionSourceSha256??null)&&row.distinctApproved===(current&&original?.decision==='distinct_costs'));
  else if(spec.name==='balanceReviews')require(row.verified===(current&&original?.decision==='verified'&&['matched','kernel_verified'].includes(object(item).sourceState as string)));
  else require(row.disclosureApproved===(current&&original?.decision==='disclose_for_qualified_close'));
  if(original)selected++;
 }
 return selected;
}
// Called after the complete typed snapshot and retained domain/audit proofs.
// Reconstruct selected original reviews; do not trust projected approval flags.
export function verifyPeriodClosingReviewHistory(snapshot:ObjectRow,closedAt:string,operations:ReadonlyMap<string,Row>){
 const components=object(snapshot.components),costWire=object(components.costs),costs=parsePeriodCloseCostInventoryWire(costWire,{businessId:snapshot.businessId as string,periodId:snapshot.periodId as string,generation:snapshot.periodGeneration as string,state:'open',startsOn:snapshot.startsOn as string,throughOn:snapshot.throughOn as string,timeZone:snapshot.timeZone as string,openingBoundary:costWire.openingBoundary as boolean}),duplicates=parsePeriodCloseCostDuplicatesWire(components.costDuplicates,costs),documents=parsePeriodCloseDocumentDuplicatesWire(components.documentDuplicates,costs,duplicates),latest=indexClosingReviewOriginals(snapshot,closedAt,operations);
 const workflow=object(components.workflow),balances=object(components.balances);
 const costItems=new Map(closeCostReviewItems(costs).map(r=>[key(r.itemKind,r.itemId),r.item]));
 const workItems=new Map<string,unknown>();for(const r of rows(workflow.pendingDrafts))workItems.set(key('pending_draft',r.draftRevisionId),r);
 for(const r of rows(workflow.unbilledWork)){const {pendingDraftIds,...rest}=r;require(Array.isArray(pendingDraftIds));workItems.set(key('unbilled_work',r.outcomeId),{...rest,pendingDraftCount:String(pendingDraftIds.length)});}
 const balanceItems=new Map(rows(balances.rows).filter(r=>['debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit'].includes(r.requirement as string)).map(r=>[key('balance_account',r.accountId),{...Object.fromEntries(['accountId','code','name','accountType','normalSide','controlKind','reportRole','requirement','bookCents','sourceState'].map(k=>[k,r[k]])),asOfOn:balances.asOfOn}]));
 let selected=0,projected=0;
 const specs:ReviewSpec[]=[{name:'costReviews',command:'finance.close_cost_review.save',items:costItems,hashField:'sourceSha256',hash:costWire.sourceSha256},
  {name:'workDisclosures',command:'finance.close_work_review.save',items:workItems,hashField:'workflowSha256',hash:workflow.sourceSha256},
  {name:'balanceReviews',command:'finance.close_work_review.save',items:balanceItems,hashField:'workflowSha256',hash:balances.sourceSha256},
  {name:'duplicateReviews',command:'finance.close_duplicate_review.save',items:new Map(duplicates.groups.map(g=>[key(null,g.id),g])),hashField:'projectionSourceSha256',hash:object(components.duplicateReviews).projectionSourceSha256},
  {name:'documentReviews',command:'finance.close_document_duplicate_review.save',items:new Map(documents.groups.map(g=>[key(null,g.id),g])),hashField:'projectionSourceSha256',hash:object(components.documentReviews).projectionSourceSha256}];
 for(const spec of specs){
  const projectedRows=rows(object(components[spec.name]).rows);selected+=verifyClosingReviewProjection(spec,projectedRows,latest,snapshot.periodGeneration);projected+=projectedRows.length;
 }
 return Object.freeze({projectedReviewRows:projected,selectedOriginalReviews:selected,latestRetainedReviewSelectionsVerified:true as const,historicalUnderlyingInventoriesVerified:false as const});
}
