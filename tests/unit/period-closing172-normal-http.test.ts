// Normal production-mode handler acceptance with an isolated adopted172 build fixture.
// Real registration remains disabled; all existing financial/authorization assertions are reused.
import {financeRuntimeFeatureNames} from '../support/registered171-finance-features.ts';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {transportFixture} from '../support/transport';
vi.mock('server-only',()=>({}));
const build=vi.hoisted(()=>({sourceSchemaVersion:172,migrationRegistrySha256:'e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff'}));
vi.mock('../../src/server/build-identity.ts',()=>({getServerBuildIdentity:()=>build}));
vi.mock('../../src/tooling/current-period-closing172-identity.ts',async importOriginal=>{
 const original=await importOriginal<typeof import('../../src/tooling/current-period-closing172-identity')>();
 return {...original,currentPeriodClosing172SourceProfile:{...original.currentPeriodClosing172SourceProfile,registered:true}};
});
import {createProductionCapabilities} from '../../src/security/production-capabilities';
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn(),query:vi.fn(),review:vi.fn(),save:vi.fn(),recover:vi.fn(),retire:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction}),productionFinanceDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
vi.mock('../../src/bookkeeping/period-closing-command.ts',()=>({reviewPeriodClosing:calls.review,savePeriodClosing:calls.save,recoverPeriodClosing:calls.recover,retirePeriodClosing:calls.retire}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';

const origin='https://crest.example.com',businessId=randomUUID(),sessionId=randomUUID(),actorId=randomUUID(),periodId=randomUUID(),epoch=randomUUID();
const config={origin,businessId,environment:'production' as const,productionCapabilities:createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},businessId,['operationResolution','finance']),ingress:{kind:'direct' as const},connectionString:'postgresql://owner:synthetic@127.0.0.1/fixture'};
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const dispatch=(enabled=true)=>createFinanceAccountHttp(config,'postgresql://finance:synthetic@127.0.0.1/fixture',{} as never,{} as never,{...Object.fromEntries(financeRuntimeFeatureNames.map(name=>[name,true])),periodClosing:enabled});
const request=(route:string,body:object,editBinding=binding)=>new Request(origin+financeAccountPrefix+route,{method:'POST',headers:{origin,cookie,'content-type':'application/json','x-crest-edit-binding':editBinding},body:JSON.stringify(body)});
const period={id:periodId,startsOn:'2026-10-01',throughOn:'2026-10-31',timeZone:'America/Indiana/Indianapolis',openingBoundary:false,operationId:randomUUID(),state:'open',generation:'0'};
const setup=()=>({schemaVersion:1,businessId,today:'2026-11-29',requestedOn:'2026-10-01',timeZone:period.timeZone,series:null,openingPeriod:null,period:{...period}});
const review={requestedOn:'2026-10-01',periodId,expectedGeneration:'0',confirmation:null};
const reference={operationId:randomUUID(),recoveryEpoch:epoch,closingId:randomUUID()};
const save={reference,periodId,expectedGeneration:'0',sourceSha256:'a'.repeat(64),planSha256:'b'.repeat(64),confirmation:{schemaVersion:1,sourceSha256:'a'.repeat(64),sourceInventoryConfirmed:true,evidence:{reference:'Synthetic complete source inventory',sha256:'c'.repeat(64)},reason:'Synthetic complete month-close review'}};
beforeEach(()=>{
 build.sourceSchemaVersion=172;build.migrationRegistrySha256='e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff';vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);
 calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:randomUUID(),sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});
 calls.query.mockImplementation(async(sql:string)=>sql.includes('pg_proc')?true:setup());
 calls.transaction.mockImplementation(async(callback:(query:typeof calls.query)=>Promise<unknown>)=>callback(calls.query));
 calls.review.mockResolvedValue({state:'review',plan:null});calls.save.mockResolvedValue({state:'conflict',reason:'source'});calls.recover.mockResolvedValue({state:'absent'});calls.retire.mockResolvedValue({state:'review_required'});
});
it('keeps normal closing routes disabled unless explicitly selected for the adopted release',async()=>{
 expect((await dispatch(false)(request('period-closing-review',review),transportFixture())).status).toBe(404);expect(calls.csrf).not.toHaveBeenCalled();expect(calls.transaction).not.toHaveBeenCalled();
 expect(()=>createFinanceAccountHttp({...config,environment:'production'},config.connectionString,{} as never,{} as never,{syntheticPeriodClosing168:true})).toThrow();
});
it('requires the private capability and a bound authenticated session',async()=>{
 calls.query.mockResolvedValue(false);expect((await dispatch()(request('period-closing-review',review),transportFixture())).status).toBe(404);expect(calls.review).not.toHaveBeenCalled();
 calls.query.mockImplementation(async(sql:string)=>sql.includes('pg_proc')?true:setup());
 expect((await dispatch()(request('period-closing-review',review,'foreign'),transportFixture())).status).toBe(400);expect(calls.review).not.toHaveBeenCalled();
});
it('derives review scope from the authenticated setup and returns private responses',async()=>{
 const response=await dispatch()(request('period-closing-review',review),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');
 expect(calls.review.mock.calls[0]?.[1].slice(1,3)).toEqual([sessionId,actorId]);expect(calls.review.mock.calls[0]?.[2]).toBe(businessId);
 expect(calls.review.mock.calls[0]?.[3]).toEqual({businessId,periodId,generation:'0',startsOn:period.startsOn,throughOn:period.throughOn,timeZone:period.timeZone,state:'open'});
 expect(calls.save).not.toHaveBeenCalled();
});
it('refuses stale review generations without invoking preparation',async()=>{
 calls.query.mockImplementation(async(sql:string)=>sql.includes('pg_proc')?true:{...setup(),period:{...period,state:'locked',generation:'1'}});
 const response=await dispatch()(request('period-closing-review',review),transportFixture());expect(response.status).toBe(409);expect(await response.json()).toEqual({state:'conflict',reason:'generation'});expect(calls.review).not.toHaveBeenCalled();
});
it('preserves original-save recovery after locking and reports uncertain commit outcomes',async()=>{
 calls.query.mockImplementation(async(sql:string)=>sql.includes('pg_proc')?true:{...setup(),period:{...period,state:'locked',generation:'1'}});
 const body={requestedOn:review.requestedOn,reviewEpoch:epoch,save};expect((await dispatch()(request('period-closing-save',body),transportFixture())).status).toBe(409);
 expect(calls.save.mock.calls[0]?.[5]).toMatchObject({periodId,generation:'0',state:'open'});
 calls.transaction.mockImplementation(async(callback:(query:typeof calls.query)=>Promise<unknown>)=>{const result=await callback(calls.query);if(calls.save.mock.calls.length>1)throw Error('PRIVATE_COMMIT_FAILURE');return result;});
 const response=await dispatch()(request('period-closing-save',body),transportFixture());expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});
});
it('allows lookup during write review but requires current ready authority for retirement',async()=>{
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'review_required'})});
 expect((await dispatch()(request('period-closing-lookup',{reference}),transportFixture())).status).toBe(200);expect(calls.recover).toHaveBeenCalledOnce();
 expect((await dispatch()(request('period-closing-retire',{reviewEpoch:epoch,reference,reason:'Synthetic absent request review'}),transportFixture())).status).toBe(400);expect(calls.retire).not.toHaveBeenCalled();
});
it('keeps a submitted request uncertain if receipt verification fails',async()=>{
 calls.save.mockRejectedValue(Error('PERIOD_CLOSING_REVIEW_REQUIRED'));
 const response=await dispatch()(request('period-closing-save',{requestedOn:review.requestedOn,reviewEpoch:epoch,save}),transportFixture());
 expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});
});
it('rejects caller-selected authority and malformed bodies before financial work',async()=>{
 expect((await dispatch()(request('period-closing-review',{...review,businessId:randomUUID()}),transportFixture())).status).toBe(400);
 expect((await dispatch()(request('period-closing-save',{requestedOn:review.requestedOn,reviewEpoch:randomUUID(),save}),transportFixture())).status).toBe(400);expect(calls.save).not.toHaveBeenCalled();expect(calls.review).not.toHaveBeenCalled();
});

it('refuses normal closing for an older, future or altered build before database access',()=>{
 for(const version of [171,173]){build.sourceSchemaVersion=version;expect(()=>dispatch()).toThrow();}
 build.sourceSchemaVersion=172;build.migrationRegistrySha256='0'.repeat(64);expect(()=>dispatch()).toThrow();expect(calls.transaction).not.toHaveBeenCalled();
});
it('rejects normal closing in test mode and refuses absent production authority',()=>{
 const modes={...Object.fromEntries(financeRuntimeFeatureNames.map(name=>[name,true])),periodClosing:true};
 expect(()=>createFinanceAccountHttp({...config,environment:'test'},config.connectionString,{} as never,{} as never,modes)).toThrow();
 expect(()=>createFinanceAccountHttp({...config,productionCapabilities:undefined} as never,config.connectionString,{} as never,{} as never,modes)).toThrow();
 expect(calls.transaction).not.toHaveBeenCalled();
});
