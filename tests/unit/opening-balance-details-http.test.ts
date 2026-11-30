import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import type {FinanceAccount} from '../../src/bookkeeping/finance-account-contract';
import {transportFixture} from '../support/transport';
import {fixture,boundary} from '../support/opening-balance-details-fixture.mjs';
import {normalizeOpeningBalanceDetails,openingBalanceDetailKinds} from '../../src/bookkeeping/opening-balance-details-contract';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),transaction:vi.fn(),query:vi.fn(),build:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction}),productionFinanceDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
vi.mock('../../src/server/build-identity.ts',()=>({getServerBuildIdentity:calls.build}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http';
import {createProductionCapabilities} from '../../src/security/production-capabilities';
import {openingBalanceDetails143SourceProfile} from '../../src/tooling/opening-balance-details143-catalog';
const origin='https://crest.example.com',businessId=randomUUID(),actorId=randomUUID(),sessionId=randomUUID(),epoch=randomUUID(),operationId=randomUUID(),worksheetRevisionId=randomUUID();
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const dispatch=(openingBalanceDetails=true)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,{moneyChannels:true,openingWorksheet:true,openingBalanceDetails});
const headers={origin,cookie:'__Host-crest_session='+randomBytes(32).toString('base64url'),'content-type':'application/json','x-crest-edit-binding':binding};
const request=(route:string,body:object,extra:Record<string,string>={})=>new Request(origin+financeAccountPrefix+'opening-balance-details-'+route,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)});
const receipt=()=>({schemaVersion:1,businessId,worksheetRevisionId,scheduleRevisionId:randomUUID(),revision:'1',operationId,auditEventId:randomUUID(),recordedBy:actorId,recordedAt:boundary.cutoverAt,evidenceSha256:'a'.repeat(64)});
function body(){const f=fixture();return{reference:{operationId,recoveryEpoch:epoch},worksheetRevisionId,draft:{worksheetRevision:'1',expectedRevision:'0',evidence:normalizeOpeningBalanceDetails(f.input,boundary,f.accounts as FinanceAccount[])}};}
beforeEach(()=>{
 vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);calls.verify.mockResolvedValue({sessionId,actorId,provider:{issuer:'https://provider.example.com/auth/v1',subject:actorId,sessionId,expiresAt:Date.now()+60000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:epoch,writeState:'ready'})});calls.transaction.mockImplementation(async action=>action(calls.query));calls.query.mockResolvedValue({state:'committed',receipt:receipt()});
});
it('keeps every route closed until explicitly configured',async()=>{
 for(const route of ['context','read','revision','history','save','lookup','retire'])expect((await dispatch(false)(request(route,{}),transportFixture())).status).toBe(404);
 expect(calls.csrf).not.toHaveBeenCalled();expect(calls.query).not.toHaveBeenCalled();
});
it('requires the exact registered143 build and finance capability for production detail composition',()=>{
 const production={...config,connectionString:'postgresql://owner:fixture-only@127.0.0.1/fixture',environment:'production' as const,productionCapabilities:createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},businessId,['operationResolution','finance'])};
 const open=(value=production)=>createFinanceAccountHttp(value,'postgresql://finance:fixture-only@127.0.0.1/fixture',{} as never,{} as never,{moneyChannels:true,openingWorksheet:true,openingBalanceDetails:true});
 const identity={schemaVersion:1,appReleaseId:'a'.repeat(40),sourceContentSha256:'a'.repeat(64),sourceSchemaVersion:143,migrationRegistrySha256:openingBalanceDetails143SourceProfile.migrationRegistrySha256};
 calls.build.mockReturnValue(identity);expect(()=>open()).not.toThrow();
 const payables=()=>createFinanceAccountHttp(production,'postgresql://finance:fixture-only@127.0.0.1/fixture',{} as never,{} as never,{moneyChannels:true,openingWorksheet:true,openingPayables:true});
 expect(payables).not.toThrow();
 for(const changed of[{sourceSchemaVersion:142},{sourceSchemaVersion:144},{migrationRegistrySha256:'b'.repeat(64)}]){calls.build.mockReturnValue({...identity,...changed});expect(()=>open()).toThrow();expect(payables).toThrow();}
 calls.build.mockReturnValue(identity);expect(()=>open({...production,productionCapabilities:undefined as never})).toThrow();expect(calls.query).not.toHaveBeenCalled();
});
it('reads actual context and versioned history only under fresh session scope',async()=>{
 const f=fixture();calls.read.mockResolvedValue({schemaVersion:1,businessId,worksheetRevisionId,worksheetRevision:'1',...boundary,accounts:f.accounts});
 const response=await dispatch()(request('context',{reviewEpoch:epoch,worksheetRevision:'1'}),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');expect(calls.read.mock.calls[0]![1].slice(7)).toEqual([businessId,epoch,'1']);
 const saved=receipt();calls.read.mockResolvedValue({schemaVersion:1,businessId,worksheetRevisionId,rows:[saved],hasMore:false});expect((await dispatch()(request('history',{reviewEpoch:epoch,worksheetRevision:'1',beforeRevision:null,pageSize:20}),transportFixture())).status).toBe(200);
 calls.read.mockResolvedValue({...saved,evidence:normalizeOpeningBalanceDetails(f.input,boundary,f.accounts as FinanceAccount[]),accounts:f.accounts});expect((await dispatch()(request('revision',{reviewEpoch:epoch,worksheetRevision:'1',revision:'1'}),transportFixture())).status).toBe(200);
 calls.read.mockResolvedValue({...saved,evidence:normalizeOpeningBalanceDetails(f.input,boundary,f.accounts as FinanceAccount[]),accounts:[]});expect((await dispatch()(request('revision',{reviewEpoch:epoch,worksheetRevision:'1',revision:'1'}),transportFixture())).status).toBe(503);
 calls.read.mockResolvedValue({schemaVersion:1,businessId,worksheetRevisionId,schedule:null});const source=await dispatch()(request('read',{reviewEpoch:epoch,worksheetRevision:'1'}),transportFixture());expect(source.status).toBe(200);expect(source.headers.get('x-crest-opening-worksheet-revision')).toBe('1');
});
it('submits the stable prepared evidence to the authoritative database without caller account authority',async()=>{
 const input=body(),response=await dispatch()(request('save',input),transportFixture());expect(response.status).toBe(200);expect(calls.read).not.toHaveBeenCalled();expect(calls.transaction).toHaveBeenCalledOnce();
 expect(calls.query.mock.calls[0]![0]).toContain('save_fictional_opening_balance_details_schedule');expect(calls.query.mock.calls[0]![1].slice(7)).toEqual([businessId,epoch,operationId,'1','0',JSON.stringify(input.draft.evidence)]);
 expect((await response.json()).receipt).not.toHaveProperty('evidence');
});
it.each(['binding','origin','csrf','session','admission'])('rejects %s failures before business SQL',async fault=>{
 if(fault==='csrf')calls.csrf.mockRejectedValue(Error('DENIED'));if(fault==='session')calls.verify.mockRejectedValue(Error('DENIED'));if(fault==='admission')calls.admit.mockResolvedValue(false);
 const extra=fault==='binding'?{'x-crest-edit-binding':'wrong'}:fault==='origin'?{origin:'https://foreign.example.com'}:{};
 expect((await dispatch()(request('save',body(),extra),transportFixture())).status).toBeGreaterThanOrEqual(400);expect(calls.query).not.toHaveBeenCalled();expect(calls.read).not.toHaveBeenCalled();
});
it('rejects forged authority/posted flags and bounds history without a database write',async()=>{
 const input=body();expect((await dispatch()(request('save',{...input,businessId:randomUUID()}),transportFixture())).status).toBe(400);
 const changed=structuredClone(input);changed.draft.evidence={...changed.draft.evidence,posted:true} as never;expect((await dispatch()(request('save',changed),transportFixture())).status).toBeGreaterThanOrEqual(400);
 expect((await dispatch()(request('history',{reviewEpoch:epoch,worksheetRevision:'1',beforeRevision:null,pageSize:51}),transportFixture())).status).toBe(400);expect(calls.query).not.toHaveBeenCalled();
});
it('resolves uncertainty using current review authority and original epoch without resaving',async()=>{
 const input=body(),reviewEpoch=randomUUID();calls.read.mockResolvedValue({state:'review_required'});
 expect(await(await dispatch()(request('lookup',{reference:input.reference,reviewEpoch}),transportFixture())).json()).toEqual({state:'review_required'});expect(calls.read.mock.calls[0]![1].slice(7)).toEqual([businessId,reviewEpoch,operationId,epoch]);
 calls.query.mockResolvedValue({state:'retired'});expect(await(await dispatch()(request('retire',{reference:input.reference,reviewEpoch,reason:'Reviewed absent attempt'}),transportFixture())).json()).toEqual({state:'retired'});expect(calls.query.mock.calls[0]![0]).toContain('retire_fictional_opening_balance_details_save');
});
it('keeps known revision conflicts distinct from uncertain commit outcomes',async()=>{
 calls.query.mockRejectedValueOnce(Error('OPENING_BALANCE_DETAILS_REVISION_CONFLICT'));expect(await(await dispatch()(request('save',body()),transportFixture())).json()).toEqual({error:'OPENING_BALANCE_DETAILS_REVISION_CONFLICT'});
 calls.query.mockRejectedValueOnce(Error('PRIVATE_DETAILS'));expect(await(await dispatch()(request('save',body()),transportFixture())).json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});
});
it('accepts the supported1000-item evidence shape without widening older JSON readers',async()=>{
 const f=fixture(),base=f.input.items.find(i=>i.kind==='equipment_cost')!;
 const items=Array.from({length:1000},(_,i)=>({...base,itemId:randomUUID(),externalId:'asset-'+i,detail:{...base.detail,assetId:randomUUID()}}));
 const reviews=openingBalanceDetailKinds.map(kind=>({kind,state:kind==='equipment_cost'?'source_recorded':'unknown',evidence:kind==='equipment_cost'?base.evidence:null,note:'Fictional retained evidence'}));
 const evidence=normalizeOpeningBalanceDetails({schemaVersion:1,reason:'Retain complete supported evidence',items,reviews},boundary,f.accounts as FinanceAccount[]),input=body();input.draft.evidence=evidence;
 expect((await dispatch()(request('save',input),transportFixture())).status).toBe(200);expect(calls.query).toHaveBeenCalledOnce();
});
