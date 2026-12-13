import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {transportFixture} from '../support/transport';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn(),query:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';
import {parseFictionalTrialBalanceV12} from '../../src/bookkeeping/opening-posted-report-contract';
import {parseRecordedIncomeStatementV3} from '../../src/bookkeeping/recorded-income-statement';
import {reconciliationFixture,reconciliationWorkspaceFixture} from '../fixtures/reconciliation';
const origin='https://crest.example.com',businessId=randomUUID(),customerId=randomUUID(),sessionId=randomUUID(),actorId=randomUUID(),epoch=randomUUID();
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const dispatch=(excessReturns=true,openingFunds=true,supplierPosting=false,matchDrafts=false)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,
 {fixedMappings:true,taxProfiles:true,categoryMappings:true,moneyChannels:true,invoicePreparation:true,invoiceDrafts:true,
  invoiceIssueTaxReview:true,invoiceIssue:true,directReceipts:true,sameDayExpenses:true,trialBalance:true,paymentCorrections:true,
  fundApplications:true,heldTips:true,invoiceCredits:true,paidInvoiceCredits:true,serviceRefunds:true,customerFundsReport:true,
  excessReceipts:true,excessReturns,openingWorksheet:true,openingFunds,supplierBillDrafts:supplierPosting,supplierPayableReview:supplierPosting,supplierPayablePosting:supplierPosting,openingPostedReports:supplierPosting&&openingFunds,statementStaging:matchDrafts,statementMatchReview:matchDrafts,statementMatchDrafts:matchDrafts});
const reviewBody={customerId,actualOn:'2026-06-04'};
it('closes every reconciliation route before authentication when the coherent capability is absent',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch);
 for(const options of [[true,true,true,false],[true,true,false,true]] as const)for(const[route,body]of [['statement-reconciliation-list',{afterStatementId:null}],['statement-reconciliation-workspace',{statementId:f.statementId}],['statement-reconciliation-review',{review:f.review}],['statement-reconciliation-approve',{approval:f.approval}],['statement-reconciliation-current',{statementId:f.statementId}],['statement-reconciliation-lookup',{reference:f.reference}]] as const)expect((await dispatch(...options)(request(route,body),transportFixture())).status).toBe(404);
 expect(calls.csrf).not.toHaveBeenCalled();expect(calls.transaction).not.toHaveBeenCalled();
});
it('loads a reconciliation plan with a locked transaction and exact fresh authority, without posting',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch);calls.query.mockResolvedValue(f.plan);
 const response=await dispatch(true,true,true,true)(request('statement-reconciliation-review',{review:f.review}),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual(f.plan);expect(response.headers.get('cache-control')).toContain('no-store');
 expect(calls.query.mock.calls[0]?.[0]).toContain('review_fictional_statement_reconciliation_v3');expect(calls.query.mock.calls[0]?.[1].slice(7)).toEqual([businessId,f.statementId,'1',null,'[]','[]']);expect(calls.read).not.toHaveBeenCalled();
 calls.query.mockRejectedValueOnce(Error('STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED'));
 const refused=await dispatch(true,true,true,true)(request('statement-reconciliation-review',{review:f.review}),transportFixture());expect(refused.status).toBe(409);expect(await refused.json()).toEqual({error:'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED'});
});
it('uses a scoped read for statement selection and a locked transaction for selected capacities',async()=>{
 const f=reconciliationWorkspaceFixture(businessId,actorId,epoch);calls.read.mockResolvedValue(f.directory);
 const listed=await dispatch(true,true,true,true)(request('statement-reconciliation-list',{afterStatementId:null}),transportFixture());expect(listed.status).toBe(200);expect(await listed.json()).toEqual(f.directory);expect(calls.transaction).not.toHaveBeenCalled();expect(calls.read.mock.calls[0]?.[0]).toContain('read_fictional_reconciliation_statements');
 calls.query.mockResolvedValue(f.workspace);const selected=await dispatch(true,true,true,true)(request('statement-reconciliation-workspace',{statementId:f.statementId}),transportFixture());expect(selected.status).toBe(200);expect(await selected.json()).toEqual(f.workspace);expect(calls.query.mock.calls[0]?.[0]).toContain('read_fictional_reconciliation_workspace');expect(calls.query.mock.calls[0]?.[1].slice(7)).toEqual([businessId,f.statementId]);
});
it('checks the exact approval receipt inside the transaction and preserves an unconfirmed outcome',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch);calls.query.mockResolvedValue({state:'committed',receipt:f.receipt});
 const response=await dispatch(true,true,true,true)(request('statement-reconciliation-approve',{approval:f.approval}),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual({state:'committed',receipt:f.receipt});
 expect(calls.query.mock.calls[0]?.[0]).toContain('approve_fictional_statement_reconciliation_v3');expect(calls.query.mock.calls[0]?.[1].slice(8)).toEqual([epoch,f.reference.operationId,f.reference.reconciliationId,f.statementId,'1',null,'0',f.approval.planSha256,'[]','[]',f.approval.reason]);
 calls.query.mockResolvedValue({state:'committed',receipt:{...f.receipt,approvedBy:randomUUID()}});
 const unknown=await dispatch(true,true,true,true)(request('statement-reconciliation-approve',{approval:f.approval}),transportFixture());expect(unknown.status).toBe(503);expect(await unknown.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});
});
it('keeps historical lookup epoch binding separate from current reconciliation status',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch),freshEpoch=randomUUID();calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:freshEpoch,writeState:'ready'})});calls.query.mockResolvedValue({state:'committed',receipt:f.receipt});
 const original=await dispatch(true,true,true,true)(request('statement-reconciliation-lookup',{reference:f.reference}),transportFixture());expect(original.status).toBe(200);expect(calls.query.mock.calls[0]?.[1].slice(8)).toEqual([freshEpoch,f.reference.operationId,epoch]);
 calls.query.mockResolvedValue({state:'needs_review',receipt:f.receipt,currentPlanSha256:null,reason:'ancestor'});
 const current=await dispatch(true,true,true,true)(request('statement-reconciliation-current',{statementId:f.statementId}),transportFixture());expect(current.status).toBe(200);expect((await current.json()).state).toBe('needs_review');
});
it('uses fresh authority for original recovery and validates the exact audited retirement reference',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch),operation={kind:'approval' as const,reference:f.reference},freshEpoch=randomUUID();calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:freshEpoch,writeState:'ready'})});calls.query.mockResolvedValue({state:'committed',receipt:f.receipt});
 const recovered=await dispatch(true,true,true,true)(request('statement-reconciliation-recover',{operation}),transportFixture());expect(recovered.status).toBe(200);expect(calls.query.mock.calls[0]?.[1].slice(8)).toEqual([freshEpoch,f.reference.operationId,epoch,'approval',f.statementId,null,f.reference.reconciliationId]);
 const retired={schemaVersion:1,state:'retired',businessId,operation,reviewEpoch:freshEpoch,auditEventId:randomUUID()};calls.query.mockResolvedValue({state:'retired',receipt:retired});
 const response=await dispatch(true,true,true,true)(request('statement-reconciliation-retire',{operation,reason:'Owner reviewed the absent original save'}),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual({state:'retired',receipt:retired});
 calls.query.mockResolvedValue({state:'retired',receipt:{...retired,operation:{...operation,reference:{...f.reference,operationId:randomUUID()}}}});
 expect((await dispatch(true,true,true,true)(request('statement-reconciliation-retire',{operation,reason:'Owner reviewed absent save'}),transportFixture())).status).toBe(503);
});
it('rejects duplicate nested reconciliation fields before authentication',async()=>{
 const f=reconciliationFixture(businessId,actorId,epoch),body=JSON.stringify({review:f.review}).replace('"draftRevision":"1"','"draftRevision":"1","draftRevision":"2"');
 const response=await dispatch(true,true,true,true)(new Request(origin+financeAccountPrefix+'statement-reconciliation-review',{method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':binding},body}),transportFixture());expect(response.status).toBe(400);expect(calls.csrf).not.toHaveBeenCalled();
});
it('gates initial empty match drafts and validates the exact version2 result inside the transaction',async()=>{
 const draft={statementId:randomUUID(),recoveryEpoch:epoch,operationId:randomUUID(),expectedRevision:'0',reason:'Reviewed unchanged statement',allocations:[],movementFromOn:'2026-06-01'};
 const saved={schemaVersion:2,businessId,statementId:draft.statementId,revision:'1',operationId:draft.operationId,recordedBy:actorId,recordedAt:'2026-06-06T12:00:00.000000Z',state:'draft',reason:draft.reason,allocations:[],movementFromOn:draft.movementFromOn};
 calls.query.mockResolvedValue({state:'committed',receipt:saved});
 const refused=await dispatch(true,true,false,true)(request('statement-match-draft-save',{draft}),transportFixture());expect(refused.status).toBe(409);expect(calls.transaction).not.toHaveBeenCalled();
 const response=await dispatch(true,true,true,true)(request('statement-match-draft-save',{draft}),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual({state:'committed',receipt:saved});
 expect(calls.query.mock.calls[0]?.[0]).toContain('save_fictional_statement_match_draft_v2');expect(calls.query.mock.calls[0]?.[1].slice(-3)).toEqual(['[]',draft.reason,draft.movementFromOn]);
 calls.query.mockResolvedValue({state:'committed',receipt:{...saved,operationId:randomUUID()}});
 expect((await dispatch(true,true,true,true)(request('statement-match-draft-save',{draft}),transportFixture())).status).toBe(503);
});
const request=(route:string,value:object,editBinding=binding)=>new Request(origin+financeAccountPrefix+route,
 {method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':editBinding},body:JSON.stringify(value)});
const input={reference:{operationId:randomUUID(),excessReturnId:randomUUID(),recoveryEpoch:epoch},openingCutoverId:randomUUID(),openingItemId:randomUUID(),
 fundLotId:randomUUID(),customerId,channelId:randomUUID(),channelVersion:'1',actualOn:'2026-06-04',firstCent:'3001',lastCent:'3600',verifiedCents:'600',
 confirmation:'Confirmed synthetic outgoing',reason:'Return documented opening deposit',externalIdentity:{namespace:'bank',id:'TX-1',rawReference:'Synthetic TX-1'}};
const receipt={schemaVersion:2,businessId,operationId:input.reference.operationId,excessReturnId:input.reference.excessReturnId,
 eventId:randomUUID(),originalPaymentId:null,originalReceiptEventId:randomUUID(),fundLotId:input.fundLotId,fundingOriginId:randomUUID(),
 parentPartitionId:randomUUID(),customerId,fundsAccountId:randomUUID(),fundsMappingId:randomUUID(),moneyAccountId:randomUUID(),
 moneyMovementId:randomUUID(),moneyChannelId:input.channelId,moneyChannelVersion:'1',evidenceId:randomUUID(),actualOn:input.actualOn,
 firstCent:input.firstCent,lastCent:input.lastCent,cents:input.verifiedCents,confirmation:input.confirmation,reason:input.reason,
 openingOrigin:{cutoverId:input.openingCutoverId,itemId:input.openingItemId}};
const review={schemaVersion:2,businessId,...reviewBody,openPeriod:true,lots:[],channels:[]};
beforeEach(()=>{vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);
 calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:customerId,sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});calls.read.mockResolvedValue(review);
 calls.query.mockResolvedValue({state:'committed',receipt});calls.transaction.mockImplementation(action=>action(calls.query));});
it('requires both existing refund and opening permissions before authentication or SQL',async()=>{
 for(const [refunds,opening]of [[false,true],[true,false]])for(const route of ['excess-return-opening-options','excess-return-opening-submit']){
  expect((await dispatch(refunds,opening)(request(route,route.endsWith('options')?reviewBody:input),transportFixture())).status).toBe(404);
 }
 expect(calls.csrf).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();expect(calls.transaction).not.toHaveBeenCalled();
});
it('uses fresh authority and a parameterized private read without a financial transaction',async()=>{
 const response=await dispatch()(request('excess-return-opening-options',reviewBody),transportFixture());expect(response.status).toBe(200);
 expect(await response.json()).toEqual(review);expect(response.headers.get('cache-control')).toContain('no-store');
 expect(calls.read.mock.calls[0]?.[0]).toContain('read_fictional_opening_excess_return_options');
 expect(calls.read.mock.calls[0]?.[1].slice(7)).toEqual([businessId,customerId,input.actualOn]);expect(calls.transaction).not.toHaveBeenCalled();
});
it('validates the exact committed opening source inside the transaction before returning success',async()=>{
 const response=await dispatch()(request('excess-return-opening-submit',input),transportFixture());expect(response.status).toBe(200);
 expect(await response.json()).toEqual({state:'committed',receipt});expect(calls.transaction).toHaveBeenCalledOnce();
 expect(calls.query.mock.calls[0]?.[0]).toContain('record_fictional_opening_excess_return');
 expect(calls.query.mock.calls[0]?.[1].slice(8,14)).toEqual([epoch,input.reference.operationId,input.reference.excessReturnId,input.openingCutoverId,input.fundLotId,customerId]);
});
it('rejects caller-selected authority, mixed payment metadata and wrong session before writing',async()=>{
 for(const body of [{...input,businessId:randomUUID()},{...input,originalPaymentId:randomUUID()},
  {...input,openingItemId:'bad'},{...input,verifiedCents:'599'}]){
  expect((await dispatch()(request('excess-return-opening-submit',body),transportFixture())).status).toBe(400);
 }
 expect((await dispatch()(request('excess-return-opening-submit',input,'wrong'),transportFixture())).status).toBe(400);
 expect(calls.transaction).not.toHaveBeenCalled();
});
it('does not acknowledge crossed returned lineage or leak private transaction failures',async()=>{
 calls.query.mockResolvedValueOnce({state:'committed',receipt:{...receipt,openingOrigin:{...receipt.openingOrigin,itemId:randomUUID()}}});
 const response=await dispatch()(request('excess-return-opening-submit',input),transportFixture());expect(response.status).toBe(503);
 expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});
 calls.query.mockRejectedValueOnce(Error('PRIVATE_DATABASE_VALUE'));const failed=await dispatch()(request('excess-return-opening-submit',input),transportFixture());
 expect(failed.status).toBe(503);expect(JSON.stringify(await failed.json())).not.toContain('PRIVATE_DATABASE_VALUE');
});
it('exposes only the reviewed ceiling refusal and retains an explicit operation conflict',async()=>{
 calls.query.mockRejectedValueOnce(Error('OPENING_REFUND_CEILING_EXCEEDED'));
 expect(await(await dispatch()(request('excess-return-opening-submit',input),transportFixture())).json()).toEqual({error:'OPENING_REFUND_CEILING_EXCEEDED'});
 calls.query.mockResolvedValueOnce({state:'conflict',reason:'operation'});
 const conflict=await dispatch()(request('excess-return-opening-submit',input),transportFixture());expect(conflict.status).toBe(409);
 expect(await conflict.json()).toEqual({state:'conflict',reason:'operation'});
});
it('closes opening reports without their complete existing capability chain',async()=>{
 for(const route of['opening-report-trial-balance','opening-report-journal','opening-report-source','opening-report-income']){
  expect((await dispatch()(request(route,{}),transportFixture())).status).toBe(404);
  expect((await dispatch(true,false,true)(request(route,{}),transportFixture())).status).toBe(404);
 }
 expect(calls.csrf).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
});
it('keeps opening-aware income readonly and preserves its wire format for the browser',async()=>{
 const value={schemaVersion:3,businessId,currency:'USD',timeZone:'UTC',observedAt:'2026-06-06T12:00:00.000000Z',fromOn:'2026-06-01',throughOn:'2026-06-06',coverageStart:'2026-06-01',
  coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates:[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27']},
  controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},
  rows:[{section:'expense',accountId:randomUUID(),code:'5000',name:'Supplies',active:true,debitCents:'200',creditCents:'0',incomeCents:'-200'}],netIncomeCents:'-200'};
 calls.read.mockResolvedValueOnce(value);
 const response=await dispatch(true,true,true)(request('opening-report-income',{fromOn:value.fromOn,throughOn:value.throughOn}),transportFixture());
 expect(response.status).toBe(200);const wire=await response.json();expect(wire).toEqual(value);
 expect(parseRecordedIncomeStatementV3(wire,businessId,value.fromOn,value.throughOn).netIncomeCents).toBe('-200');
 expect(calls.read.mock.calls[0]?.[1].slice(7)).toEqual([businessId,value.fromOn,value.throughOn]);expect(calls.transaction).not.toHaveBeenCalled();
});
it('exposes the opening ledger capability only when explicitly enabled and reads an exact retained source',async()=>{
 const enabled=await dispatch(true,true,true)(request('context',{}),transportFixture());expect(enabled.headers.get('x-crest-opening-posted-reports')).toBe('1');
 const legacy=await dispatch()(request('context',{}),transportFixture());expect(legacy.headers.get('x-crest-opening-posted-reports')).toBeNull();
 const componentId=randomUUID(),sourceSha256='a'.repeat(64);
 const source={state:'ready',schemaVersion:1,businessId,componentId,cutoverId:randomUUID(),openedOn:'2026-06-01',kind:'bank',sourceId:randomUUID(),sourceItemId:null,
  sourceVersion:'1',sourceSha256,accountId:randomUUID(),debitCents:'10000',creditCents:'0',reference:'Original bank statement',description:null,documents:[]};
 calls.read.mockResolvedValueOnce(source);
 const response=await dispatch(true,true,true)(request('opening-report-source',{componentId,sourceSha256}),transportFixture());
 expect(response.status).toBe(200);expect(await response.json()).toEqual(source);expect(calls.read.mock.calls[0]?.[1].slice(7)).toEqual([businessId,componentId,sourceSha256]);
 expect(calls.transaction).not.toHaveBeenCalled();
 calls.read.mockResolvedValueOnce({...source,sourceSha256:'c'.repeat(64)});
 const crossed=await dispatch(true,true,true)(request('opening-report-source',{componentId,sourceSha256}),transportFixture());expect(crossed.status).toBe(400);
});
it('validates and preserves the trial-balance wire format for the separate browser parse',async()=>{
 const value={schemaVersion:12,businessId,currency:'USD',throughOn:'2026-06-04',observedAt:'2026-06-04T12:00:00.000000Z',timeZone:'UTC',coverageStart:null,postedEventCount:'0',
  coverage:{complete:false,openingBalancesIncluded:false,reconciliationVerified:false,templates:[...Array.from({length:12},(_,index)=>'P'+String(index+1).padStart(2,'0')),'P14','P15','P27']},
  controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},
  refundDue:{count:'0',totalCents:'0',rows:[]},rows:[],totals:{debitCents:'0',creditCents:'0',debitBalanceCents:'0',creditBalanceCents:'0'}};
 calls.read.mockResolvedValueOnce(value);
 const response=await dispatch(true,true,true)(request('opening-report-trial-balance',{throughOn:value.throughOn}),transportFixture());expect(response.status).toBe(200);
 const wire=await response.json();expect(wire).toEqual(value);expect(parseFictionalTrialBalanceV12(wire,businessId,value.throughOn).refundDue.truncated).toBe(false);
 expect(calls.transaction).not.toHaveBeenCalled();
});
it('reads opening journal privately with an exact cursor/hash and no transaction, preserving snapshot-change refusal',async()=>{
 const body={throughOn:'2026-06-04',accountId:null,afterLineId:null,sourceSha256:null};
 const value={schemaVersion:17,businessId,currency:'USD',throughOn:body.throughOn,observedAt:'2026-06-04T12:00:00.000000Z',timeZone:'UTC',coverageStart:null,postedEventCount:'0',
  coverage:{complete:false,openingBalancesIncluded:false,reconciliationVerified:false,templates:[...Array.from({length:12},(_,index)=>'P'+String(index+1).padStart(2,'0')),'P14','P15','P27']},
  controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},
  refundDue:{count:'0',totalCents:'0',rows:[]},rows:[],hasMore:false,nextAfterLineId:null,sourceSha256:'b'.repeat(64)};
 calls.read.mockResolvedValueOnce(value);
 const response=await dispatch(true,true,true)(request('opening-report-journal',body),transportFixture());
 expect(response.status).toBe(200);expect(await response.json()).toEqual(value);expect(response.headers.get('cache-control')).toContain('no-store');
 expect(calls.read.mock.calls[0]?.[0]).toContain('read_fictional_journal_v17');
 expect(calls.read.mock.calls[0]?.[1].slice(7)).toEqual([businessId,body.throughOn,null,null,40,null]);expect(calls.transaction).not.toHaveBeenCalled();
 calls.read.mockClear();
 expect((await dispatch(true,true,true)(request('opening-report-journal',{...body,afterLineId:randomUUID()}),transportFixture())).status).toBe(400);expect(calls.read).not.toHaveBeenCalled();
 calls.read.mockRejectedValueOnce(Error('FINANCE_REPORT_SNAPSHOT_CHANGED'));
 const changed=await dispatch(true,true,true)(request('opening-report-journal',{...body,afterLineId:randomUUID(),sourceSha256:'b'.repeat(64)}),transportFixture());
 expect(changed.status).toBe(409);expect(await changed.json()).toEqual({error:'FINANCE_REPORT_SNAPSHOT_CHANGED'});
});
