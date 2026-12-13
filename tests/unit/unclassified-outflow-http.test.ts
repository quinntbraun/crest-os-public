import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {financeRuntimeFeatureNames} from '../support/registered171-finance-features.ts';
import {transportFixture} from '../support/transport';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn(),query:vi.fn(),available:vi.fn(),dispatch:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
vi.mock('../../src/bookkeeping/unclassified-outflow-capability.ts',()=>({unclassifiedOutflowsAvailable:calls.available}));
vi.mock('../../src/bookkeeping/unclassified-outflow-workspace.ts',async()=>({...await vi.importActual('../../src/bookkeeping/unclassified-outflow-workspace.ts'),dispatchUnclassifiedOutflow:calls.dispatch}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import {unclassified174SourceProfile} from '../../src/tooling/unclassified174-identity';

const origin='https://crest.example.com',businessId=randomUUID(),sessionId=randomUUID(),actorId=randomUUID(),epoch=randomUUID();
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const handler=(enabled=true)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,{...Object.fromEntries(financeRuntimeFeatureNames.map(name=>[name,true])),syntheticOwnerWorkspace167:true,syntheticUnclassified174:enabled});
const request=(route:string,body:object,editBinding=binding)=>new Request(origin+financeAccountPrefix+route,{method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':editBinding},body:JSON.stringify(body)});
beforeEach(()=>{
 vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);calls.available.mockResolvedValue(true);
 calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:randomUUID(),sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});calls.query.mockResolvedValue(true);
 calls.transaction.mockImplementation(async callback=>callback(calls.query,AbortSignal.timeout(5000)));
 calls.dispatch.mockResolvedValue({state:'absent'});
});
it('keeps every new route closed before authentication unless the trusted candidate option is selected',async()=>{
 const response=await handler(false)(request('unclassified-outflow-options',{}),transportFixture());expect(response.status).toBe(404);expect(calls.csrf).not.toHaveBeenCalled();expect(calls.transaction).not.toHaveBeenCalled();
 expect(()=>createFinanceAccountHttp({...config,environment:'production'},config.connectionString,{} as never,{} as never,{syntheticUnclassified174:true})).toThrow();
 expect(registeredUnclassifiedOutflowRuntimeBuild({sourceSchemaVersion:174,migrationRegistrySha256:unclassified174SourceProfile.migrationRegistrySha256})).toBe(false);
 expect(registeredUnclassifiedOutflowRuntimeBuild({sourceSchemaVersion:175,migrationRegistrySha256:unclassified174SourceProfile.migrationRegistrySha256})).toBe(false);
});
it('requires the complete database capability and a bound session before dispatch',async()=>{
 calls.available.mockResolvedValue(false);expect((await handler()(request('unclassified-outflow-lookup',{reviewEpoch:epoch,reference:{}}),transportFixture())).status).toBe(404);expect(calls.dispatch).not.toHaveBeenCalled();
 calls.available.mockResolvedValue(true);expect((await handler()(request('unclassified-outflow-lookup',{reviewEpoch:epoch,reference:{}},'foreign'),transportFixture())).status).toBe(400);expect(calls.dispatch).not.toHaveBeenCalled();
});
it('uses fresh provider verification and derives the owner identity from the current session',async()=>{
 const response=await handler()(request('unclassified-outflow-options',{}),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');
 expect(await response.json()).toEqual({businessId,ownerActorId:actorId,recoveryEpoch:epoch,writeState:'ready'});expect(calls.verify.mock.calls.at(-1)?.[3]).toBe(true);expect(calls.dispatch).not.toHaveBeenCalled();
});
it('blocks stale or paused writes while preserving original lookup',async()=>{
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'paused'})});
 const body={reviewEpoch:epoch,save:{}};expect((await handler()(request('unclassified-outflow-save',body),transportFixture())).status).toBe(409);expect(calls.dispatch).not.toHaveBeenCalled();
 expect((await handler()(request('unclassified-outflow-lookup',{reviewEpoch:epoch,reference:{}}),transportFixture())).status).toBe(200);expect(calls.dispatch).toHaveBeenCalledOnce();
 calls.dispatch.mockClear();calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:randomUUID(),writeState:'ready'})});expect((await handler()(request('unclassified-outflow-save',body),transportFixture())).status).toBe(400);expect(calls.dispatch).not.toHaveBeenCalled();
});
it('requires acknowledged commit and reports an interrupted submission without retry or private error text',async()=>{
 calls.dispatch.mockImplementation(async(_route,_query,_args,_business,_epoch,_input,submitted)=>{submitted();return {state:'committed',receipt:{}};});
 calls.transaction.mockImplementation(async callback=>{const result=await callback(calls.query,AbortSignal.timeout(5000));if(result?.state==='committed')throw Error('PRIVATE_COMMIT_FAILURE');return result;});
 const response=await handler()(request('unclassified-outflow-save',{reviewEpoch:epoch,save:{}}),transportFixture());expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});expect(calls.dispatch).toHaveBeenCalledOnce();
});
it('retains closed request fields and enforces origin, method and admission before commands',async()=>{
 const dispatch=handler();expect((await dispatch(request('unclassified-outflow-options',{ownerActorId:randomUUID()}),transportFixture())).status).toBe(400);
 const foreign=request('unclassified-outflow-options',{});foreign.headers.set('origin','https://foreign.invalid');expect((await dispatch(foreign,transportFixture())).status).toBe(400);
 expect((await dispatch(new Request(origin+financeAccountPrefix+'unclassified-outflow-options',{method:'GET'}),transportFixture())).status).toBe(405);
 calls.admit.mockResolvedValue(false);expect((await dispatch(request('unclassified-outflow-options',{}),transportFixture())).status).toBe(429);expect(calls.dispatch).not.toHaveBeenCalled();
});
