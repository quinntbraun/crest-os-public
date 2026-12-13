import {legacyPurpose,legacyCodes} from './legacy-journal.ts';
import {reviewedPurpose} from './reviewed-book-journal.ts';
import {parseUnclassifiedSuspense,unclassifiedReportControls,unclassifiedTemplatesFor,unclassifiedJournalSourceTemplates,unclassifiedJournalSourcePurposes} from './unclassified-report-shared.ts';
import {feeReportTemplates} from './fee-report-contract.ts';
import {ownerMoneyReportControls,ownerMoneyReportTemplates} from './owner-money-report-contract.ts';
import {customerDate,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountCode,financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';
import {parseRefundDue} from './posted-report-v10-contract.ts';
import {openingSourceAccountRules} from './opening-source-account-rules.ts';

const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
const positive=(value:unknown):value is string=>amount(value)&&value!=='0';
const signed=(value:unknown):value is string=>amount(value)||typeof value==='string'&&/^-[1-9][0-9]{0,29}$/.test(value);
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const controls=['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie'];
const sourceTemplates:Record<string,string[]>={invoice:['P01','P02'],payment:['P03'],fund_application:['P04'],unapplication:['P05'],
 tip_realization:['P06'],invoice_credit:['P07'],service_refund:['P08'],excess_return:['P09'],tip_return:['P10'],
 refund_transfer_adjustment:['P08','P09','P10'],collection_failure:['P11'],collection_failure_recredit:['P11'],
 collection_failure_settlement:['P11'],posted_expense:['P12'],supplier_payable:['P14'],supplier_settlement:['P15'],opening_cutover:['P27'],business_transfer_leg:['P17','P18','P19'],opening_transfer_settlement:['P18'],money_account_fee:['P20']};
const sourcePurposes:Record<string,string[]>={invoice:['ar','discount','service_revenue','tax_payable'],payment:['receipt_money','receipt_ar','receipt_funds','receipt_fee','tip_revenue','tip_tax'],
 fund_application:['apply_funds','apply_ar'],unapplication:['unapply_ar','unapply_funds'],tip_realization:['tip_funds','tip_revenue','tip_tax'],
 invoice_credit:['credit_returns','credit_tax','credit_ar','credit_discount'],service_refund:['refund_funds','refund_money'],
 excess_return:['excess_return_funds','excess_return_money'],tip_return:['tip_return_money','tip_return_revenue','tip_return_tax'],
 refund_transfer_adjustment:['refund_transfer_money','refund_transfer_funds','refund_transfer_fee'],
 collection_failure:['collection_failure_money','collection_failure_funds','collection_failure_ar','collection_failure_tip_revenue','collection_failure_tip_tax'],
 collection_failure_recredit:['collection_recredit_money','collection_recredit_funds'],collection_failure_settlement:['collection_settlement_money','collection_settlement_ar','collection_settlement_funds','collection_settlement_tip_revenue','collection_settlement_tip_tax'],
 posted_expense:['expense_cost','expense_money'],supplier_payable:['supplier_bill_cost','supplier_bill_payable'],supplier_settlement:['supplier_settlement_payable','supplier_settlement_money'],business_transfer_leg:['transfer_origin_money','transfer_destination_money','transfer_transit','transfer_fee'],opening_transfer_settlement:['opening_transfer_money','opening_transfer_transit','opening_transfer_fee'],money_account_fee:['money_account_fee_money','money_account_fee_expense']};
const referenceKinds=new Set([...Object.keys(sourceTemplates),'invoice_item','receivable','money_movement','allocation','fund_lot',
 'funding_origin','funding_partition','collection_failure_component','collection_failure_settlement_component','opening_component',
 'opening_source','opening_item','opening_receivable_origin','opening_funds_item','opening_supplier_bill','supplier_bill','customer','prior_refund_event','original_refund_event','business_transfer','fee_component']);
const fields=['lineId','eventId','entryId','effectiveOn','commitSequence','eventSequence','entrySequence','template','purpose',
 'accountId','code','name','debitCents','creditCents','runningBalanceCents','operationId','source','references'];
const contextFields=['schemaVersion','businessId','currency','observedAt','throughOn','timeZone','coverageStart','coverage','controls','postedEventCount','refundDue'];
const ownerSourceTemplates:Record<string,string[]>={...sourceTemplates,owner_settlement:['P21','P31'],owner_funding_correction:['P21'],owner_capital_return_reversal:['P21']};
const ownerSourcePurposes:Record<string,string[]>={...sourcePurposes,
 payment:[...sourcePurposes.payment!,'receipt_custody'],posted_expense:[...sourcePurposes.posted_expense!,'expense_custody','expense_owner_funding'],
 owner_settlement:['owner_repayment','owner_repayment_custody','owner_capital_return','owner_capital_return_custody'],
 owner_funding_correction:['owner_correction_capital','owner_correction_payable','owner_correction_payable_opening'],
 owner_capital_return_reversal:['owner_capital_return_restore','owner_capital_return_restore_custody']};
const ownerReferenceKinds=new Set([...referenceKinds,...Object.keys(ownerSourceTemplates),'custody_movement','owner_opening_obligation']);
const actualReturnSourceTemplates={...ownerSourceTemplates,owner_actual_capital_return:['P21']};
const actualReturnSourcePurposes={...ownerSourcePurposes,owner_actual_capital_return:['owner_actual_return_capital','owner_actual_return_custody']};
const actualReturnReferenceKinds=new Set([...ownerReferenceKinds,'owner_actual_capital_return']);
const unclassifiedSourceTemplates={...actualReturnSourceTemplates,...unclassifiedJournalSourceTemplates};
const unclassifiedSourcePurposes={...actualReturnSourcePurposes,...unclassifiedJournalSourcePurposes};
const unclassifiedReferenceKinds=new Set([...actualReturnReferenceKinds,...Object.keys(unclassifiedJournalSourceTemplates),'book_origin','legacy_target','unclassified_resolution','external_money_event']);

function parseSource(input:unknown,template:string,purpose:string,ownerMoney:boolean,actualReturn=false,unclassified=false){
 const supportedTemplates:Record<string,string[]>=unclassified?unclassifiedSourceTemplates:actualReturn?actualReturnSourceTemplates:ownerMoney?ownerSourceTemplates:sourceTemplates,supportedPurposes:Record<string,string[]>=unclassified?unclassifiedSourcePurposes:actualReturn?actualReturnSourcePurposes:ownerMoney?ownerSourcePurposes:sourcePurposes;
 check(input!==null&&typeof input==='object'&&!Array.isArray(input));
 const value=input as Record<string,unknown>;
 check(typeof value.kind==='string');
 const opening=value.kind==='opening_cutover';
 check(exact(value,['kind','id',...(opening?['componentId','componentKind','sourceId','sourceItemId','sourceVersion','sourceSha256']:[])])
  &&customerUuid(value.id)&&Object.hasOwn(supportedTemplates,value.kind)&&supportedTemplates[value.kind]!.includes(template));
 if(opening){
  check(customerUuid(value.componentId)&&typeof value.componentKind==='string'
   &&(Object.hasOwn(openingSourceAccountRules,value.componentKind)||value.componentKind==='opening_equity')
   &&purpose==='opening_'+value.componentKind&&customerUuid(value.sourceId)
   &&(value.sourceItemId===null||customerUuid(value.sourceItemId))&&positive(value.sourceVersion)&&sha(value.sourceSha256));
  return {kind:'opening_cutover' as const,id:value.id,componentId:value.componentId,componentKind:value.componentKind,
   sourceId:value.sourceId,sourceItemId:value.sourceItemId,sourceVersion:value.sourceVersion,sourceSha256:value.sourceSha256};
 }
 check(supportedPurposes[value.kind]!.includes(purpose));
 return {kind:value.kind,id:value.id};
}

function parseJournal(value:unknown,businessId:string,throughOn:string,accountId:string|null,
 afterLineId:string|null,expectedSourceSha256:string|null,pageSize:number,ownerMoney:boolean,actualReturn=false,unclassified=false){
 const suspenseValue=value&&typeof value==='object'&&'suspense' in value?value.suspense:null;
 const templates=unclassified?unclassifiedTemplatesFor(suspenseValue,value&&typeof value==='object'&&'coverage' in value?value.coverage:null):ownerMoney?ownerMoneyReportTemplates:feeReportTemplates;
 const requiredControls=unclassified?unclassifiedReportControls:ownerMoney?ownerMoneyReportControls:controls;
 check(Number.isInteger(pageSize)&&pageSize>=1&&pageSize<=100&&(accountId===null||customerUuid(accountId))
  &&(afterLineId===null||customerUuid(afterLineId))&&(afterLineId===null)===(expectedSourceSha256===null)
  &&(expectedSourceSha256===null||sha(expectedSourceSha256)));
 check(exact(value,[...contextFields,...(unclassified?['suspense']:[]),'rows','hasMore','nextAfterLineId','sourceSha256'])&&value.schemaVersion===(unclassified?21:actualReturn?20:ownerMoney?19:18)
  &&customerUuid(businessId)&&value.businessId===businessId&&value.currency==='USD'&&customerDate(throughOn)&&value.throughOn===throughOn
  &&typeof value.observedAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(value.observedAt)&&Number.isFinite(Date.parse(value.observedAt))
  &&typeof value.timeZone==='string'&&/^[A-Za-z_0-9+\-/]{1,80}$/.test(value.timeZone)&&amount(value.postedEventCount)
  &&(value.coverageStart===null||customerDate(value.coverageStart)&&value.coverageStart<=throughOn)
  &&(value.coverageStart===null)===(value.postedEventCount==='0')
  &&exact(value.coverage,['complete','openingBalancesIncluded','reconciliationVerified','templates'])
  &&value.coverage.complete===false&&value.coverage.reconciliationVerified===false&&typeof value.coverage.openingBalancesIncluded==='boolean'
  &&Array.isArray(value.coverage.templates)&&value.coverage.templates.length===templates.length
  &&templates.every((template,index)=>(value.coverage as {templates:unknown[]}).templates[index]===template)
  &&exact(value.controls,requiredControls)&&Object.values(value.controls).every(flag=>flag===true)
  &&Array.isArray(value.rows)&&value.rows.length<=pageSize&&typeof value.hasMore==='boolean'
  &&(value.nextAfterLineId===null||customerUuid(value.nextAfterLineId))&&value.hasMore===(value.nextAfterLineId!==null)
  &&sha(value.sourceSha256)&&(expectedSourceSha256===null||expectedSourceSha256===value.sourceSha256));
 const suspense=unclassified?parseUnclassifiedSuspense(value.suspense):undefined;
 const coverageStart=value.coverageStart,refundDue=parseRefundDue(value.refundDue,throughOn),openingIncluded=value.coverage.openingBalancesIncluded;
 const lines=new Set<string>(),components=new Set<string>(),running=new Map<string,bigint>();
 let prior:readonly(string|bigint)[]|undefined;
 const rows=value.rows.map((row:unknown)=>{
  check(exact(row,fields)&&customerUuid(row.lineId)&&row.lineId!==afterLineId&&!lines.has(row.lineId)
   &&customerUuid(row.eventId)&&customerUuid(row.entryId)&&customerUuid(row.operationId)&&customerDate(row.effectiveOn)
   &&coverageStart!==null&&row.effectiveOn>=coverageStart&&row.effectiveOn<=throughOn
   &&positive(row.commitSequence)&&positive(row.eventSequence)&&positive(row.entrySequence)
   &&typeof row.template==='string'&&templates.includes(row.template)&&financeAccountReviewReason(row.purpose)
   &&customerUuid(row.accountId)&&(accountId===null||row.accountId===accountId)&&financeAccountCode(row.code)&&financeAccountReviewReason(row.name)
   &&amount(row.debitCents)&&amount(row.creditCents)&&(row.debitCents==='0')!==(row.creditCents==='0')&&signed(row.runningBalanceCents)
   &&Array.isArray(row.references)&&row.references.length>0&&row.references.length<=40);
  const source=parseSource(row.source,row.template,row.purpose,ownerMoney,actualReturn,unclassified);
  if(source.kind==='legacy_settlement')check(legacyPurpose(row.template,row.purpose)&&(row.purpose==='legacy_money'||legacyCodes[row.purpose]===row.code));
  if(source.kind==='book_adjustment')check(templates.includes('P36')&&reviewedPurpose(row.template,row.purpose));
  let refPrevious='';
  const references=row.references.map((reference:unknown)=>{
   check(exact(reference,['kind','id'])&&typeof reference.kind==='string'&&(unclassified?unclassifiedReferenceKinds:actualReturn?actualReturnReferenceKinds:ownerMoney?ownerReferenceKinds:referenceKinds).has(reference.kind)&&customerUuid(reference.id));
   const position=reference.kind+'\0'+reference.id;check(position>refPrevious);refPrevious=position;
   return {kind:reference.kind,id:reference.id};
  });
  check(references.some(ref=>ref.kind===source.kind&&ref.id===source.id));
  if('componentId' in source){
   check(!components.has(source.componentId)&&openingIncluded
    &&references.some(ref=>ref.kind==='opening_component'&&ref.id===source.componentId)
    &&references.some(ref=>ref.kind==='opening_source'&&ref.id===source.sourceId)
    &&(source.sourceItemId===null||references.some(ref=>ref.kind==='opening_item'&&ref.id===source.sourceItemId)));
   components.add(source.componentId);
  }
  const position=[row.effectiveOn,row.template==='P27'?0n:1n,BigInt(row.commitSequence),BigInt(row.eventSequence),BigInt(row.entrySequence),row.lineId] as const;
  if(prior){const changed=position.findIndex((part,index)=>part!==prior![index]);check(changed>=0&&position[changed]!>prior[changed]!);}
  prior=position;lines.add(row.lineId);
  const previous=running.get(row.accountId),next=BigInt(row.runningBalanceCents);
  if(previous!==undefined||afterLineId===null)check(next===(previous??0n)+BigInt(row.debitCents)-BigInt(row.creditCents));
  running.set(row.accountId,next);
  return {lineId:row.lineId,eventId:row.eventId,entryId:row.entryId,effectiveOn:row.effectiveOn,commitSequence:row.commitSequence,
   eventSequence:row.eventSequence,entrySequence:row.entrySequence,template:row.template,purpose:row.purpose,accountId:row.accountId,
   code:row.code,name:row.name,debitCents:row.debitCents,creditCents:row.creditCents,runningBalanceCents:row.runningBalanceCents,
   operationId:row.operationId,source,references};
 });
 check(!value.hasMore||rows.length===pageSize&&rows.at(-1)?.lineId===value.nextAfterLineId);
 return {schemaVersion:18 as const,businessId,currency:'USD' as const,throughOn,observedAt:value.observedAt,timeZone:value.timeZone,
  ...(suspense?{suspense}:{}),coverageStart,postedEventCount:value.postedEventCount,coverage:value.coverage,controls:value.controls,refundDue,
  rows,hasMore:value.hasMore,nextAfterLineId:value.nextAfterLineId,sourceSha256:value.sourceSha256};
}
export function parseFeeJournalV18(value:unknown,businessId:string,throughOn:string,accountId:string|null,afterLineId:string|null,expectedSourceSha256:string|null,pageSize=40){
 return parseJournal(value,businessId,throughOn,accountId,afterLineId,expectedSourceSha256,pageSize,false);
}
export function parseOwnerMoneyJournalV19(value:unknown,businessId:string,throughOn:string,accountId:string|null,afterLineId:string|null,expectedSourceSha256:string|null,pageSize=40){
 return {...parseJournal(value,businessId,throughOn,accountId,afterLineId,expectedSourceSha256,pageSize,true),schemaVersion:19 as const};
}
export function parseOwnerActualReturnJournalV20(value:unknown,businessId:string,throughOn:string,accountId:string|null,afterLineId:string|null,expectedSourceSha256:string|null,pageSize=40){
 return {...parseJournal(value,businessId,throughOn,accountId,afterLineId,expectedSourceSha256,pageSize,true,true),schemaVersion:20 as const};
}

export function parseUnclassifiedJournalV21(value:unknown,businessId:string,throughOn:string,accountId:string|null,afterLineId:string|null,expectedSourceSha256:string|null,pageSize=40){
 const parsed=parseJournal(value,businessId,throughOn,accountId,afterLineId,expectedSourceSha256,pageSize,true,true,true);
 check(parsed.suspense!==undefined);return {...parsed,schemaVersion:21 as const,suspense:parsed.suspense};
}
