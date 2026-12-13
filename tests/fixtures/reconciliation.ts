import {randomUUID} from 'node:crypto';
import type {ReconciliationReview,ReconciliationApproval} from '../../src/bookkeeping/statement-reconciliation-contract';
export function reconciliationFixture(businessId=randomUUID(),actorId=randomUUID(),epoch=randomUUID()){
 const statementId=randomUUID(),hash='a'.repeat(64);
 const review:ReconciliationReview={statementId,draftRevision:'1',previousReconciliationId:null,openingAllocations:[],timingEvidence:[]};
 const reference={operationId:randomUUID(),reconciliationId:randomUUID(),statementId,recoveryEpoch:epoch};
 const checks={opening_ties:true,statement_ties:true,rows_matched:true,timing_supported:true,book_ties:true,book_sources_tie:true,allocations_valid:true,notes_valid:true};
 const plan={schemaVersion:3,scope:'continuous_dedicated_statement_review',continuityKind:'initial',previousReconciliationId:null,previousPlanSha256:null,previousGeneration:null,previousClosingCents:null,previousThroughOn:null,carriedTimingSources:[],
  businessId,statementId,accountId:randomUUID(),channelVersionId:randomUUID(),startsOn:'2026-06-01',endsOn:'2026-06-06',draftRevision:'1',draftOperationId:randomUUID(),fileSha256:hash,rowsSha256:hash,openingCents:'10000',closingCents:'10000',statementDifferenceCents:'0',
  cutoverId:randomUUID(),openingApprovalId:randomUUID(),openingSourceMaterialSha256:hash,openingPlanSha256:hash,openingChannelVersionId:randomUUID(),openingBankEvidenceSha256:hash,openingStockCents:'10000',openingTimingSources:[],ledgerSourceSha256:hash,
  bookCents:'10000',supportedOutstandingCents:'0',bookDifferenceCents:'0',timingItems:[],allocations:[],openingAllocations:[],checks,readyForApprovalReview:true,planSha256:'f'.repeat(64)};
 const approval:ReconciliationApproval={reference,review,expectedGeneration:'0',planSha256:plan.planSha256,reason:'Reviewed complete synthetic statement'};
 const receipt={schemaVersion:1,businessId,accountId:plan.accountId,statementId,reconciliationId:reference.reconciliationId,generation:'1',draftRevision:'1',operationId:reference.operationId,approvedBy:actorId,approvedAt:'2026-06-06T12:00:00.000000Z',planSha256:plan.planSha256};
 return {businessId,actorId,epoch,statementId,review,reference,plan,approval,receipt};
}
export function reconciliationWorkspaceFixture(businessId=randomUUID(),actorId=randomUUID(),epoch=randomUUID()){
 const f=reconciliationFixture(businessId,actorId,epoch);
 const workspace={state:'loaded',schemaVersion:1,businessId,observedAt:'2026-06-06T12:00:00.000000Z',
  statement:{statementId:f.statementId,accountId:f.plan.accountId,channelVersionId:f.plan.channelVersionId,startsOn:f.plan.startsOn,endsOn:f.plan.endsOn,openingCents:'10000',closingCents:'10000',statementDifferenceCents:'0',rowCount:0,fileSha256:f.plan.fileSha256,rowsSha256:f.plan.rowsSha256,dateConvention:'Bank local settlement date',completenessEvidence:'Complete synthetic statement reviewed'},
  account:{accountId:f.plan.accountId,code:'1000',name:'Business bank',channelLabel:'Crest checking',maskedSuffix:'1234'},accountGeneration:'0',draft:null,
  preparation:{state:'initial',previous:null,previousThroughOn:null,previousClosingCents:null},rows:[],sources:[],ordinaryMatchesSupported:true,current:{state:'absent'},history:[],historyHasMore:false,savedReview:null};
 const directory={schemaVersion:1,businessId,afterStatementId:null,hasMore:false,rows:[{statementId:f.statementId,accountId:f.plan.accountId,accountCode:'1000',accountName:'Business bank',channelLabel:'Crest checking',maskedSuffix:'1234',startsOn:f.plan.startsOn,endsOn:f.plan.endsOn,openingCents:'10000',closingCents:'10000',statementDifferenceCents:'0',rowCount:0,approval:null}]};
 return {...f,workspace,directory};
}
