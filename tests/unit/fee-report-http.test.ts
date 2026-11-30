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
import {financeRuntimeFeatureNames} from '../../src/bookkeeping/finance-runtime-configuration';
import {feeReportTemplates,parseFeeTrialBalanceV13,parseFeeRecordedIncomeV4} from '../../src/bookkeeping/fee-report-contract';
import {parseFeeJournalV18} from '../../src/bookkeeping/fee-journal-report-contract';
const origin='https://crest.example.com',businessId=randomUUID(),sessionId=randomUUID(),actorId=randomUUID(),epoch=randomUUID();
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url'),cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const dispatch=(feeReports=true)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,{...Object.fromEntries(financeRuntimeFeatureNames.filter(name=>name!=='ownerExternalMatching'&&name!=='ownerExternalEvidence'&&name!=='ownerMoneyReports'&&name!=='ownerActualReturns').map(name=>[name,true])),feeReports,moneyAccountFees:feeReports,embeddedTransferFees:feeReports,embeddedReceiptFees:feeReports,embeddedRefundFees:feeReports,closeWorkReviews:feeReports,feeAttribution:feeReports});
const request=(route:string,body:object,headers:Record<string,string>={})=>new Request(origin+financeAccountPrefix+route,{method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':binding,...headers},body:JSON.stringify(body)});
const throughOn='2026-06-30',fromOn='2026-06-01',coverage={complete:false,openingBalancesIncluded:false,reconciliationVerified:false,templates:feeReportTemplates},controls={ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true,feeSourcesTie:true};
const common={businessId,currency:'USD',throughOn,observedAt:'2026-07-01T12:00:00.000000Z',timeZone:'UTC',coverageStart:null,coverage,controls};
const trial=()=>({...common,schemaVersion:13,postedEventCount:'0',refundDue:{count:'0',totalCents:'0',rows:[]},rows:[],totals:{debitCents:'0',creditCents:'0',debitBalanceCents:'0',creditBalanceCents:'0'}});
beforeEach(()=>{vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:actorId,sessionId,expiresAt:Date.now()+60000}});calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});calls.transaction.mockImplementation(async action=>action(calls.query));calls.query.mockResolvedValue(true);calls.read.mockResolvedValue(trial());});
it('selects and preserves the fee trial wire after capability and session checks',async()=>{
 const response=await dispatch()(request('opening-report-trial-balance',{throughOn}),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');const wire=await response.json();expect(wire).toEqual(trial());expect(parseFeeTrialBalanceV13(wire,businessId,throughOn).controls.feeSourcesTie).toBe(true);expect(calls.read.mock.calls[0]![0]).toContain('read_fictional_trial_balance_v13');expect(calls.query.mock.calls[0]![1][0]).toHaveLength(5);expect(calls.verify).toHaveBeenCalledOnce();
});
it('keeps the legacy trial reader when fee reports are disabled',async()=>{
 const old=trial();const {feeSourcesTie,...priorControls}=old.controls;void feeSourcesTie;calls.read.mockResolvedValue({...old,schemaVersion:12,controls:priorControls,coverage:{...coverage,templates:[...feeReportTemplates.filter(t=>!['P17','P18','P19','P20'].includes(t))]}});const response=await dispatch(false)(request('opening-report-trial-balance',{throughOn}),transportFixture());expect(response.status).toBe(200);expect(calls.read.mock.calls[0]![0]).toContain('read_fictional_trial_balance_v12');expect(calls.query).not.toHaveBeenCalled();
});
it('validates fee income and the new typed journal without relabelling older wires',async()=>{
 const income={...common,schemaVersion:4,fromOn,rows:[],netIncomeCents:'0'};calls.read.mockResolvedValue(income);const first=await dispatch()(request('opening-report-income',{fromOn,throughOn}),transportFixture());expect(first.status).toBe(200);expect(parseFeeRecordedIncomeV4(await first.json(),businessId,fromOn,throughOn).feeSourcesTie).toBe(true);
 const journal={...common,schemaVersion:18,postedEventCount:'0',refundDue:{count:'0',totalCents:'0',rows:[]},rows:[],hasMore:false,nextAfterLineId:null,sourceSha256:'b'.repeat(64)};calls.read.mockResolvedValue(journal);const second=await dispatch()(request('opening-report-journal',{throughOn,accountId:null,afterLineId:null,sourceSha256:null}),transportFixture());expect(second.status).toBe(200);expect(parseFeeJournalV18(await second.json(),businessId,throughOn,null,null,null).schemaVersion).toBe(18);expect(calls.read.mock.calls.at(-1)![0]).toContain('read_fictional_journal_v18');
});
it('refuses unavailable readers and incorrect source authority before returning figures',async()=>{
 calls.query.mockResolvedValue(false);expect((await dispatch()(request('opening-report-trial-balance',{throughOn}),transportFixture())).status).toBe(404);expect(calls.read).not.toHaveBeenCalled();calls.query.mockResolvedValue(true);calls.read.mockResolvedValue({...trial(),businessId:randomUUID()});expect((await dispatch()(request('opening-report-trial-balance',{throughOn}),transportFixture())).status).toBe(400);
});
it.each(['binding','origin','csrf','session'])('rejects invalid %s before capability or report SQL',async fault=>{
 if(fault==='csrf')calls.csrf.mockRejectedValue(Error('NO_CSRF'));if(fault==='session')calls.verify.mockRejectedValue(Error('NO_SESSION'));const headers=fault==='binding'?{'x-crest-edit-binding':'wrong'}:fault==='origin'?{origin:'https://foreign.example.com'}:{};expect((await dispatch()(request('opening-report-trial-balance',{throughOn},headers),transportFixture())).status).toBeGreaterThanOrEqual(400);expect(calls.read).not.toHaveBeenCalled();expect(calls.query).not.toHaveBeenCalled();
});

it('routes dated fee options through scoped capability checks',async()=>{
 const options={schemaVersion:1,businessId,actualOn:throughOn,businessOn:'2026-07-01',timeZone:'UTC',period:{id:randomUUID(),startsOn:fromOn,throughOn,timeZone:'UTC',generation:'0',state:'open'},channels:[{channelId:randomUUID(),versionId:randomUUID(),version:'1',label:'Synthetic business bank',kind:'bank',accountId:randomUUID(),accountCode:'1000',maskedSuffix:'1234',providerNamespace:'synthetic-bank'}],feeMappingId:randomUUID(),unattributedEmbeddedFees:false,completeBooks:false};
 calls.query.mockResolvedValueOnce(true).mockResolvedValueOnce(options);const result=await dispatch()(request('money-account-fee-options',{actualOn:throughOn}),transportFixture());expect(result.status).toBe(200);expect(await result.json()).toEqual(options);expect(calls.query.mock.calls[0]![1][0]).toHaveLength(5);expect(calls.query.mock.calls[1]![0]).toContain('read_fictional_money_account_fee_options');
});
it('refuses fee entry when its readers or feature are unavailable',async()=>{
 calls.query.mockResolvedValue(false);expect((await dispatch()(request('money-account-fee-directory',{beforeSequence:null}),transportFixture())).status).toBe(404);expect((await dispatch(false)(request('money-account-fee-directory',{beforeSequence:null}),transportFixture())).status).toBe(404);
});
it('keeps an interrupted fee save unknown instead of reporting success',async()=>{
 const operation={operationId:randomUUID(),recoveryEpoch:epoch,feeId:randomUUID(),componentId:randomUUID()},save={operation,body:{feeId:operation.feeId,componentId:operation.componentId,actualOn:throughOn,channelId:randomUUID(),channelVersion:'1',cents:'125',economicFee:{businessId,providerNamespace:'synthetic-bank',externalAccountId:randomUUID(),namespace:'fee_record',id:'Fee-Reference-1',normalizationRule:'exact_case_v1'},debitEvidence:{namespace:'statement_reference',id:'Debit-1',rawReference:'Debit-1',confirmation:'Synthetic verified settled debit'},feeEvidence:{reference:'Synthetic fee notice',sha256:'f'.repeat(64)},reason:'Synthetic bank charge'}};
 calls.query.mockResolvedValueOnce(true).mockRejectedValueOnce(Error('CONNECTION_ENDED'));const result=await dispatch()(request('money-account-fee-save',{reviewEpoch:epoch,save}),transportFixture());expect(result.status).toBe(503);expect(await result.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});expect(calls.query.mock.calls[1]![0]).toContain('record_fictional_money_account_fee');
});
