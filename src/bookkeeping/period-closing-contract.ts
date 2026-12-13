import {customerDate,customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const emptyArraySha256='4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945';
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parsePeriodCloseSourceConfirmation(value:unknown){
 require(exact(value,['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason'])&&value.schemaVersion===1&&hash(value.sourceSha256)&&value.sourceInventoryConfirmed===true&&financeAccountReviewReason(value.reason));
 return Object.freeze({schemaVersion:1 as const,sourceSha256:value.sourceSha256,sourceInventoryConfirmed:true as const,evidence:evidence(value.evidence),reason:value.reason});
}
export function parsePeriodClosingReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','closingId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.closingId)&&new Set(Object.values(value)).size===3);
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,closingId:value.closingId});
}
export type PeriodClosingReference=ReturnType<typeof parsePeriodClosingReference>;
export function parsePeriodClosingBody(value:unknown){
 require(exact(value,['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation'])&&customerUuid(value.periodId)&&customerVersion(value.expectedGeneration,true)&&BigInt(value.expectedGeneration)%2n===0n&&BigInt(value.expectedGeneration)<9223372036854775807n&&hash(value.sourceSha256)&&hash(value.planSha256));
 const confirmation=parsePeriodCloseSourceConfirmation(value.confirmation);require(confirmation.sourceSha256===value.sourceSha256);
 return Object.freeze({reference:parsePeriodClosingReference(value.reference),periodId:value.periodId,expectedGeneration:value.expectedGeneration,sourceSha256:value.sourceSha256,planSha256:value.planSha256,confirmation});
}
export type PeriodClosingBody=ReturnType<typeof parsePeriodClosingBody>;
const controls=['openings','receivables','customer_funds','money_movements','supplier_payables','debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody','reconciliations','outstanding_items','source_inventory'];
const blockerCodes=new Set(['source_snapshot_invalid','source_inventory_missing','ledger_or_source_controls','period_locked','ownership_unresolved','suspense_unresolved','duplicate_candidates_unresolved','cost_boundary_unresolved','required_disclosures_missing','exception_identity_conflict',...controls.map(key=>'control:'+key)]);
export function parsePeriodClosingResultWire(input:unknown,businessId:string,reference:PeriodClosingReference,request?:PeriodClosingBody){
 require(input!==null&&typeof input==='object'&&!Array.isArray(input));const value=input as Record<string,unknown>;
 if(value.state==='absent'||value.state==='review_required'){require(exact(value,['state']));return Object.freeze({state:value.state});}
 if(value.state==='retired'){
  require(exact(value,['state','receipt'])&&exact(value.receipt,['schemaVersion','profile','businessId','operationId','closingId','originalEpoch','reviewEpoch','reason','auditEventId']));const r=value.receipt;
  require(customerUuid(businessId)&&r.schemaVersion===1&&r.profile==='crest.period-closing-retirement.v1'&&r.businessId===businessId&&r.operationId===reference.operationId&&r.closingId===reference.closingId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  parsePeriodClosingReference(reference);return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.period-closing-retirement.v1' as const,businessId,operationId:reference.operationId,closingId:reference.closingId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 if(value.state==='conflict'){require(exact(value,['state','reason'])&&(value.reason==='operation'||value.reason==='generation'||value.reason==='source'||value.reason==='plan'));return Object.freeze({state:'conflict' as const,reason:value.reason});}
 if(value.state==='blocked'){require(exact(value,['state','blockers'])&&Array.isArray(value.blockers)&&value.blockers.length>0&&value.blockers.length<=32&&value.blockers.every(code=>typeof code==='string'&&blockerCodes.has(code))&&new Set(value.blockers).size===value.blockers.length);return Object.freeze({state:'blocked' as const,blockers:Object.freeze([...value.blockers] as string[])});}
 require(value.state==='committed'&&exact(value,['state','receipt']));return Object.freeze({state:'committed' as const,receipt:parsePeriodClosingReceipt(value.receipt,businessId,reference,request)});
}
// Compact wire receipt. Full report, source snapshot, reconciliation IDs and
// exception register belong to retained private close evidence, not per-tab state.
// Parsing this object is not an acknowledged database COMMIT or write authority.
export function parsePeriodClosingReceipt(value:unknown,businessId:string,reference:PeriodClosingReference,request?:PeriodClosingBody){
 require(customerUuid(businessId));parsePeriodClosingReference(reference);
 require(exact(value,['schemaVersion','profile','businessId','closingId','periodId','scope','previousGeneration','lockedGeneration','lockId','kind','sourceSnapshotSha256','planSha256','reportSha256','exceptionCount','exceptionRegisterSha256','reconciliationCount','reconciliationIdsSha256','sourceCoverageEvidence','reason','operationId','recoveryEpoch','actorId','recordedAt','ownerDeclaredSourceCompleteness','periodGenerationAdvanced','originalEvidenceRetained','postedHistoryChanged','lockPerformed','completeBooks']));
 require(value.schemaVersion===1&&value.profile==='crest.period-closing.v1'&&value.businessId===businessId&&value.closingId===reference.closingId&&value.operationId===reference.operationId&&value.recoveryEpoch===reference.recoveryEpoch&&customerUuid(value.periodId)&&customerUuid(value.lockId)&&customerUuid(value.actorId)&&customerInstant(value.recordedAt)&&financeAccountReviewReason(value.reason));
 require(customerVersion(value.previousGeneration,true)&&BigInt(value.previousGeneration)%2n===0n&&customerVersion(value.lockedGeneration)&&BigInt(value.lockedGeneration)===BigInt(value.previousGeneration)+1n&&(value.kind==='clean'||value.kind==='qualified'));
 require([value.sourceSnapshotSha256,value.planSha256,value.reportSha256,value.exceptionRegisterSha256,value.reconciliationIdsSha256].every(hash)&&customerVersion(value.exceptionCount,true)&&BigInt(value.exceptionCount)<=10000n&&customerVersion(value.reconciliationCount,true)&&BigInt(value.reconciliationCount)<=1000n);
 require((value.kind==='clean')===(value.exceptionCount==='0')&&(value.exceptionCount!=='0'||value.exceptionRegisterSha256===emptyArraySha256)&&(value.reconciliationCount!=='0'||value.reconciliationIdsSha256===emptyArraySha256));
 require(value.ownerDeclaredSourceCompleteness===true&&value.periodGenerationAdvanced===true&&value.originalEvidenceRetained===true&&value.postedHistoryChanged===false&&value.lockPerformed===true&&value.completeBooks===false);
 const scope=value.scope;require(exact(scope,['startsOn','throughOn','timeZone','openingBoundary'])&&customerDate(scope.startsOn)&&customerDate(scope.throughOn)&&scope.startsOn<=scope.throughOn&&scope.startsOn.slice(0,7)===scope.throughOn.slice(0,7)&&typeof scope.timeZone==='string'&&scope.timeZone.length<=128&&typeof scope.openingBoundary==='boolean'&&(scope.openingBoundary||scope.startsOn.endsWith('-01')));
 const next=new Date(scope.throughOn+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);require(next.getUTCDate()===1);
 try{const day=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:scope.timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value.recordedAt)).map(part=>[part.type,part.value]));require(scope.throughOn<[day.year!.padStart(4,'0'),day.month,day.day].join('-'));}catch{throw Error('PERIOD_CLOSING_REVIEW_REQUIRED');}
 const sourceCoverageEvidence=evidence(value.sourceCoverageEvidence);
 if(request){const body=parsePeriodClosingBody(request);require(body.reference.operationId===reference.operationId&&body.reference.recoveryEpoch===reference.recoveryEpoch&&body.reference.closingId===reference.closingId&&body.periodId===value.periodId&&body.expectedGeneration===value.previousGeneration&&body.sourceSha256===value.sourceSnapshotSha256&&body.planSha256===value.planSha256&&body.confirmation.reason===value.reason&&body.confirmation.evidence.reference===sourceCoverageEvidence.reference&&body.confirmation.evidence.sha256===sourceCoverageEvidence.sha256);}
 return Object.freeze({schemaVersion:1 as const,profile:'crest.period-closing.v1' as const,businessId,closingId:reference.closingId,operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,periodId:value.periodId,lockId:value.lockId,actorId:value.actorId,recordedAt:value.recordedAt,reason:value.reason,previousGeneration:value.previousGeneration,lockedGeneration:value.lockedGeneration,kind:value.kind,sourceSnapshotSha256:value.sourceSnapshotSha256 as string,planSha256:value.planSha256 as string,reportSha256:value.reportSha256 as string,exceptionRegisterSha256:value.exceptionRegisterSha256 as string,reconciliationIdsSha256:value.reconciliationIdsSha256 as string,exceptionCount:value.exceptionCount,reconciliationCount:value.reconciliationCount,sourceCoverageEvidence,scope:Object.freeze({startsOn:scope.startsOn,throughOn:scope.throughOn,timeZone:scope.timeZone,openingBoundary:scope.openingBoundary}),ownerDeclaredSourceCompleteness:true as const,periodGenerationAdvanced:true as const,originalEvidenceRetained:true as const,postedHistoryChanged:false as const,completeBooks:false as const,lockPerformed:true as const});
}
