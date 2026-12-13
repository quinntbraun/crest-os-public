import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {transportFixture} from '../support/transport';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';
const origin='https://crest.example.com',businessId=randomUUID(),customerId=randomUUID(),receivableId=randomUUID(),sessionId=randomUUID(),actorId=randomUUID();
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const dispatch=(fundApplications=true)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,
 {fixedMappings:true,taxProfiles:true,categoryMappings:true,moneyChannels:true,invoicePreparation:true,invoiceDrafts:true,
  invoiceIssueTaxReview:true,invoiceIssue:true,directReceipts:true,sameDayExpenses:true,trialBalance:true,paymentCorrections:true,fundApplications});
const body={customerId,receivableId,effectiveOn:'2026-11-14'};
const request=(value:object=body,editBinding=binding)=>new Request(origin+financeAccountPrefix+'fund-application-receivable-options',
 {method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':editBinding},body:JSON.stringify(value)});
const ready={state:'review',schemaVersion:2,businessId,customerId,receivableId,invoiceId:null,effectiveOn:'2026-11-14',
 receivableSource:{kind:'opening',originId:randomUUID(),cutoverId:randomUUID(),reference:'LEGACY-25',effectiveOn:'2026-06-01'},
 availableBalanceCents:'15000',openPeriod:true,lots:[]};
beforeEach(()=>{vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);
 calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:customerId,sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:ready.receivableSource.cutoverId,writeState:'ready'})});calls.read.mockResolvedValue(ready);});
it('keeps the new reader closed without the existing fund-application capability',async()=>{
 expect((await dispatch(false)(request(),transportFixture())).status).toBe(404);expect(calls.csrf).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
});
it('uses a private parameterized receivable read with fresh bound authority and no write transaction',async()=>{
 const response=await dispatch()(request(),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual(ready);
 expect(response.headers.get('cache-control')).toContain('no-store');expect(calls.verify).toHaveBeenCalledOnce();
 expect(calls.read.mock.calls[0]?.[0]).toContain('read_fictional_receivable_funds_application_options');
 expect(calls.read.mock.calls[0]?.[1].slice(7)).toEqual([businessId,customerId,receivableId,body.effectiveOn]);expect(calls.transaction).not.toHaveBeenCalled();
});
it('rejects caller-selected authority, malformed identities and another session binding before SQL',async()=>{
 for(const value of[{...body,businessId:randomUUID()},{...body,invoiceId:randomUUID()},{...body,receivableId:'bad'}]){
  expect((await dispatch()(request(value),transportFixture())).status).toBe(400);expect(calls.read).not.toHaveBeenCalled();
 }
 expect((await dispatch()(request(body,'wrong'),transportFixture())).status).toBe(400);expect(calls.read).not.toHaveBeenCalled();
});
it('preserves explicit absence and refuses crossed result identities without leaking amounts or database messages',async()=>{
 calls.read.mockResolvedValueOnce({state:'absent'});expect(await(await dispatch()(request(),transportFixture())).json()).toEqual({state:'absent'});
 calls.read.mockResolvedValueOnce({...ready,receivableId:randomUUID()});const crossed=await dispatch()(request(),transportFixture());expect(crossed.status).toBe(400);expect(JSON.stringify(await crossed.json())).not.toContain('15000');
 calls.read.mockRejectedValueOnce(Error('PRIVATE_DATABASE_VALUE'));const failed=await dispatch()(request(),transportFixture());expect(failed.status).toBe(400);expect(JSON.stringify(await failed.json())).not.toContain('PRIVATE_DATABASE_VALUE');
});
