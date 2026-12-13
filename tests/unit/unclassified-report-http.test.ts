import {readFileSync} from 'node:fs';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {transportFixture} from '../support/transport';
import {financeRuntimeFeatureNames} from '../support/registered171-finance-features';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn(),analytical:vi.fn(),query:vi.fn(),capability:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction,analyticalTransaction:calls.analytical})}));
vi.mock('../../src/bookkeeping/unclassified-report-capability.ts',()=>({unclassifiedReportsAvailable:calls.capability}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';
const fixture=(name:string)=>JSON.parse(readFileSync(new URL('../fixtures/unclassified-reports176/'+name+'.json',import.meta.url),'utf8'));
const trial=fixture('trial'),income=fixture('income'),journal=fixture('journal-pages')[0].value;
const origin='https://crest.example.com',businessId=trial.businessId,sessionId=randomUUID(),actorId=randomUUID(),epoch=randomUUID();
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url'),cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const dispatch=()=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,{...Object.fromEntries(financeRuntimeFeatureNames.map(name=>[name,true])),syntheticOwnerWorkspace167:true,syntheticUnclassified174:true});
const request=(route:string,body:object,headers:Record<string,string>={})=>new Request(origin+financeAccountPrefix+route,{method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':binding,...headers},body:JSON.stringify(body)});
beforeEach(()=>{
 vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:actorId,sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});calls.transaction.mockImplementation(async action=>action(calls.query));calls.analytical.mockImplementation(async action=>action(calls.query));calls.capability.mockResolvedValue(true);
 calls.read.mockRejectedValue(Error('ORDINARY_LOOKUP_BUDGET_EXCEEDED'));
 calls.query.mockImplementation(async(sql:string)=>sql.includes('read_fictional_trial_balance_v16(')?structuredClone(trial):sql.includes('read_fictional_recorded_income_statement_v7(')?structuredClone(income):sql.includes('read_fictional_journal_v21(')?structuredClone(journal):true);
});
it.each([
 ['opening-report-trial-balance',{throughOn:trial.throughOn},16],
 ['opening-report-income',{fromOn:income.fromOn,throughOn:income.throughOn},7],
 ['opening-report-journal',{throughOn:journal.throughOn,accountId:null,afterLineId:null,sourceSha256:null},21],
])('runs %s through the dedicated whole-book read budget and validates the exact protocol',async(route,body,version)=>{
 const response=await dispatch()(request(route,body),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');expect((await response.json()).schemaVersion).toBe(version);expect(calls.read).not.toHaveBeenCalled();expect(calls.capability).toHaveBeenCalledOnce();expect(calls.transaction).toHaveBeenCalledOnce();expect(calls.analytical).toHaveBeenCalledOnce();
});
it('does not publish an unbalanced report returned by the database',async()=>{
 const altered=structuredClone(trial);altered.totals.debitCents=(BigInt(altered.totals.debitCents)+1n).toString();calls.query.mockImplementation(async(sql:string)=>sql.includes('read_fictional_trial_balance_v16(')?altered:true);
 const response=await dispatch()(request('opening-report-trial-balance',{throughOn:trial.throughOn}),transportFixture());expect(response.status).toBe(400);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_REQUEST_FAILED'});
});
it('does not let a caller select a new protocol when its exact capability is absent',async()=>{
 calls.capability.mockResolvedValue(false);calls.read.mockResolvedValue(trial);
 const response=await dispatch()(request('opening-report-trial-balance',{throughOn:trial.throughOn},{'x-crest-unclassified-reports-176':'1'}),transportFixture());expect(response.status).toBe(400);expect(calls.read.mock.calls[0]![0]).toContain('read_fictional_trial_balance_v15(');expect(calls.query.mock.calls.some(([sql])=>sql.includes('read_fictional_trial_balance_v16('))).toBe(false);
});
it.each(['binding','origin','csrf','session'])('refuses invalid %s before discovering or reading current reports',async fault=>{
 if(fault==='csrf')calls.csrf.mockRejectedValue(Error('NO_CSRF'));if(fault==='session')calls.verify.mockRejectedValue(Error('NO_SESSION'));
 const headers=fault==='binding'?{'x-crest-edit-binding':'wrong'}:fault==='origin'?{origin:'https://foreign.example.com'}:{};
 const response=await dispatch()(request('opening-report-trial-balance',{throughOn:trial.throughOn},headers),transportFixture());expect(response.status).toBeGreaterThanOrEqual(400);expect(calls.capability).not.toHaveBeenCalled();expect(calls.query).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
});
