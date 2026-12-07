import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),save:vi.fn(),list:vi.fn(),history:vi.fn(),lookup:vi.fn(),context:vi.fn(),profile:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf,createLegacyCsvCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/customer/customer-directory.ts',async original=>({...await original<typeof import('../../src/customer/customer-directory.ts')>(),createCustomerDirectory:()=>calls}));
import {createCustomerHttp} from '../../src/customer/customer-http.ts';
import {CustomerDirectoryError} from '../../src/customer/customer-directory.ts';
import {draftFromCustomer} from '../../src/customer/customer-contract.ts';
import {customerFixture,customerBusiness} from '../support/customer-fixture.ts';
import {transportFixture} from '../support/transport';
import {createProductionCapabilities,productionCapabilityNames} from '../../src/security/production-capabilities';
const origin='https://crest.example.com',opaque=randomBytes(32).toString('base64url'),cookie=`__Host-crest_session=${opaque}`,epoch=randomUUID(),operation=randomUUID(),row=customerFixture();
const config={origin,businessId:customerBusiness,environment:'production' as const,ingress:{kind:'direct' as const},connectionString:'unused'};
const dispatch=()=>createCustomerHttp(config,{} as never,{} as never);
const projection=(value:object)=>({forServer:()=>value,toJSON:()=>{throw new Error('private');}});
const save=()=>({schemaVersion:1,operationId:operation,customerId:row.id,recoveryEpoch:epoch,expectedVersion:'0',...draftFromCustomer(row)});
const receipt=()=>({state:'committed',operationId:operation,recoveryEpoch:epoch,receipt:{schemaVersion:1,businessId:customerBusiness,customerId:row.id,customerVersion:'1',auditEventId:randomUUID()}});
const listing=()=>({schemaVersion:1,businessId:customerBusiness,customers:[row],hasMore:false});
const request=(path='context',body:unknown={},headers:Record<string,string>={},method='POST',signal?:AbortSignal)=>new Request(origin+'/api/business/customers/'+path,{method,headers:{origin,'content-type':'application/json',cookie,...headers},...(!['GET','HEAD'].includes(method)?{body:typeof body==='string'?body:JSON.stringify(body)}:{}),...(signal?{signal}:{})});
beforeEach(()=>{vi.resetAllMocks();calls.csrf.mockResolvedValue(randomUUID());calls.admit.mockResolvedValue(true);calls.save.mockResolvedValue(projection(receipt()));calls.list.mockResolvedValue(projection(listing()));calls.lookup.mockResolvedValue(projection({state:'absent'}));calls.history.mockResolvedValue(projection({state:'absent'}));calls.context.mockResolvedValue(projection({schemaVersion:1,businessId:customerBusiness,writeState:'ready',recoveryEpoch:epoch,legalName:'Private unneeded field'}));});
async function failure(response:Response,status=400,error='CUSTOMER_REQUEST_FAILED'){
  expect(response.status).toBe(status);expect(await response.json()).toEqual({error});expect(response.headers.get('cache-control')).toContain('no-store');expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");expect(response.headers.has('set-cookie')).toBe(false);expect(response.headers.has('access-control-allow-origin')).toBe(false);
}
it('requires a canonical configured business',()=>expect(()=>createCustomerHttp({...config,businessId:'browser supplied'},{} as never,{} as never)).toThrow('CUSTOMER_HTTP_CONFIGURATION_REQUIRED'));
it('admits production imports only through a matching grant and always advertises queued application',async()=>{
 const enabled={...config,productionCapabilities:createProductionCapabilities({productionActivation:'ready'},customerBusiness,['customers','operationResolution','contactImports'])};
 const response=await createCustomerHttp(enabled,{} as never,{} as never)(request(),transportFixture());
 expect(response.status).toBe(200);
 for(const stage of ['Batches','Effects','Targets','Decisions','Approvals','Downloads'])expect(response.headers.get('X-Crest-Legacy-Contact-'+stage)).toBe('1');
 expect(response.headers.get('X-Crest-Legacy-Contact-Applications')).toBe('background');
 const ordinary=await dispatch()(request(),transportFixture());expect(ordinary.headers.has('X-Crest-Legacy-Contact-Batches')).toBe(false);
 for(const value of [config,enabled])expect(()=>createCustomerHttp(value,{} as never,{} as never,false,false,true)).toThrow('CUSTOMER_HTTP_CONFIGURATION_REQUIRED');
});
it('adopts production customer profiles only through matching accepted composition and required history',async()=>{
 const enabled={...config,recordJobHistory:true,customerProfile:true,productionCapabilities:createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},customerBusiness,productionCapabilityNames)};
 const input={customerId:row.id,afterAssociationId:null,pageSize:10};calls.profile.mockResolvedValue(projection({scope:'private-profile-port'}));
 const run=createCustomerHttp(enabled,{} as never,{} as never),response=await run(request('profile',input),transportFixture());
 expect(response.status).toBe(200);expect(calls.profile).toHaveBeenCalledWith(opaque,customerBusiness,input,expect.any(AbortSignal));
 expect(calls.admit.mock.invocationCallOrder[0]).toBeLessThan(calls.profile.mock.invocationCallOrder[0]!);
 const context=await run(request(),transportFixture());expect(context.headers.get('X-Crest-Customer-Profile')).toBe('1');
 for(const refused of [{...config,recordJobHistory:true,customerProfile:true},{...enabled,recordJobHistory:false},{...enabled,productionCapabilities:createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},randomUUID(),productionCapabilityNames)}])expect(()=>createCustomerHttp(refused,{} as never,{} as never)).toThrow('CUSTOMER_HTTP_CONFIGURATION_REQUIRED');
});
it('context checks crm read and current authority after committed admission, returning a session-bound advisory edit marker',async()=>{
 const session=randomUUID();calls.csrf.mockResolvedValue(session);const response=await dispatch()(request(),transportFixture());
 expect(await response.json()).toEqual({schemaVersion:1,businessId:customerBusiness,writeState:'ready',recoveryEpoch:epoch});expect(calls.list).toHaveBeenCalledWith(opaque,{businessId:customerBusiness,search:'',afterId:null,includeArchived:false,pageSize:1},expect.any(AbortSignal));
 expect(calls.csrf.mock.invocationCallOrder[0]).toBeLessThan(calls.admit.mock.invocationCallOrder[0]!);expect(calls.admit.mock.invocationCallOrder[0]).toBeLessThan(calls.list.mock.invocationCallOrder[0]!);expect(calls.list.mock.invocationCallOrder[0]).toBeLessThan(calls.context.mock.invocationCallOrder[0]!);
 const marker=createHash('sha256').update('crest.customer.edit.v1\0').update(customerBusiness).update('\0').update(session).digest('base64url');expect(response.headers.get('x-crest-edit-binding')).toBe(marker);expect(marker).not.toBe(createHash('sha256').update(opaque).digest('base64url'));
});
it('paused context keeps null epoch and never substitutes authority',async()=>{calls.context.mockResolvedValue(projection({schemaVersion:1,businessId:customerBusiness,writeState:'paused',recoveryEpoch:null}));expect(await(await dispatch()(request(),transportFixture())).json()).toEqual({schemaVersion:1,businessId:customerBusiness,writeState:'paused',recoveryEpoch:null});});
it('flat save injects only the configured business and preserves stable IDs, raw values and exact version',async()=>{
 const value=receipt(),input={...save(),expectedVersion:'9007199254740993',phone:'(317) 555-0100',email:null,notes:'\\N\n=private é 😀'};calls.save.mockResolvedValue(projection(value));const response=await dispatch()(request('save',input),transportFixture());expect(response.status).toBe(200);expect(await response.json()).toEqual(value);
 const {schemaVersion,operationId,customerId,recoveryEpoch,expectedVersion,...draft}=input;expect(calls.save).toHaveBeenCalledWith(opaque,{schemaVersion,businessId:customerBusiness,operationId,customerId,recoveryEpoch,expectedVersion,draft},expect.any(AbortSignal));expect(calls.save).toHaveBeenCalledTimes(1);expect(calls.lookup).not.toHaveBeenCalled();expect(calls.context).not.toHaveBeenCalled();
});
it.each([{state:'conflict',reason:'operation'},{state:'conflict',reason:'customer'},{state:'conflict',reason:'version',currentVersion:'9007199254740994'}])('conflicts remain409 without retry or replacement: %o',async value=>{calls.save.mockResolvedValue(projection(value));const response=await dispatch()(request('save',save()),transportFixture());expect(response.status).toBe(409);expect(await response.json()).toEqual(value);expect(calls.save).toHaveBeenCalledTimes(1);});
it('directory preserves the exact page cursor/archive intent and safely JSON-encodes source text',async()=>{
 const value=listing();value.customers=[customerFixture({display_name:'<script>private</script>'})];calls.list.mockResolvedValue(projection(value));const input={search:'%_literal',afterId:row.id,includeArchived:true,pageSize:50},response=await dispatch()(request('list',input),transportFixture());expect(response.status).toBe(200);expect(response.headers.get('content-type')).toContain('application/json');expect(await response.json()).toEqual(value);expect(calls.list).toHaveBeenCalledWith(opaque,{businessId:customerBusiness,...input},expect.any(AbortSignal));expect(response.headers.has('x-crest-edit-binding')).toBe(false);
});
it('historical operation lookup and source history never call save or current context',async()=>{
 const run=dispatch(),value=receipt();calls.lookup.mockResolvedValue(projection(value));expect(await(await run(request('operation',{operationId:operation}),transportFixture())).json()).toEqual(value);
 const input={customerId:row.id,afterVersion:'9007199254740993',pageSize:20};expect(await(await run(request('history',input),transportFixture())).json()).toEqual({state:'absent'});expect(calls.history).toHaveBeenCalledWith(opaque,{businessId:customerBusiness,...input},expect.any(AbortSignal));expect(calls.save).not.toHaveBeenCalled();expect(calls.context).not.toHaveBeenCalled();
});
it.each(['missing','context/','%63ontext','context?query=private','toString','__proto__'])('rejects noncanonical route %s before IO',async path=>{await failure(await dispatch()(request(path),transportFixture()),404);expect(calls.csrf).not.toHaveBeenCalled();expect(calls.admit).not.toHaveBeenCalled();});
it.each(['GET','PATCH','OPTIONS'])('requires POST, never%s',async method=>{const response=await dispatch()(request('context',{}, {},method),transportFixture());expect(response.headers.get('allow')).toBe('POST');await failure(response,405);expect(calls.csrf).not.toHaveBeenCalled();});
it.each([{origin:'https://evil.example.com'},{'sec-fetch-site':'cross-site'},{'content-type':'text/plain'},{cookie:''},{cookie:`${cookie}; ${cookie}`}])('rejects request protection failures before authorization: %o',async headers=>{await failure(await dispatch()(request('save',save(),headers),transportFixture()));expect(calls.csrf).not.toHaveBeenCalled();expect(calls.admit).not.toHaveBeenCalled();});
it.each([{...save(),businessId:randomUUID()},{...save(),actorId:randomUUID()},{...save(),phone:{nested:'bad'}},{...save(),expectedVersion:1},{...save(),customerSince:'2026-02-30'},{...save(),displayName:'line\nbreak'},'[]','x'.repeat(8193)])('rejects malformed or authority-bearing save before admission: %o',async input=>{await failure(await dispatch()(request('save',input),transportFixture()));expect(calls.csrf).not.toHaveBeenCalled();expect(calls.save).not.toHaveBeenCalled();});
it('rejects escaped duplicate flat keys before CSRF/admission',async()=>{const raw=JSON.stringify(save()).replace('"schemaVersion":1','"schemaVersion":1,"schema\\u0056ersion":1');await failure(await dispatch()(request('save',raw),transportFixture()));expect(calls.admit).not.toHaveBeenCalled();});
it.each([['list',{search:'',afterId:null,includeArchived:false,pageSize:51}],['history',{customerId:row.id,afterVersion:'0',pageSize:21}],['operation',{operationId:'not UUID'}]] as const)('rejects invalid%s arguments before admission',async(route,input)=>{await failure(await dispatch()(request(route,input),transportFixture()));expect(calls.admit).not.toHaveBeenCalled();});
it('CSRF failure never consumes allowance or reaches customer work',async()=>{calls.csrf.mockRejectedValue(new Error('private detail'));await failure(await dispatch()(request(),transportFixture()));expect(calls.admit).not.toHaveBeenCalled();expect(calls.list).not.toHaveBeenCalled();});
it('limited or uncertain admission stops all domain work without a retry',async()=>{calls.admit.mockResolvedValue(false);let response=await dispatch()(request('save',save()),transportFixture());expect(response.headers.get('retry-after')).toBe('60');await failure(response,429,'CUSTOMER_REQUEST_LIMITED');calls.admit.mockRejectedValue(new Error('private SQL'));response=await dispatch()(request('save',save()),transportFixture());await failure(response,503);expect(calls.save).not.toHaveBeenCalled();});
it.each([['CUSTOMER_SAVE_NOT_SUBMITTED',503],['CUSTOMER_SAVE_DENIED',403],['RECOVERY_REVIEW_REQUIRED',409],['CUSTOMER_SAVE_OUTCOME_UNKNOWN',503]] as const)('maps only fixed save error%s',async(code,status)=>{calls.save.mockRejectedValue(new CustomerDirectoryError(code));await failure(await dispatch()(request('save',save()),transportFixture()),status,code);expect(calls.save).toHaveBeenCalledTimes(1);expect(calls.lookup).not.toHaveBeenCalled();});
it.each(['unexpected','projection','cancelled'])('possible submitted save stays unknown after%s',async mode=>{const controller=new AbortController();calls.save.mockImplementation(async()=>{if(mode==='unexpected')throw new Error('private SQL detail');if(mode==='projection')return {forServer(){throw new Error('private projection');}};controller.abort();return projection(receipt());});await failure(await dispatch()(request('save',save(),{},'POST',controller.signal),transportFixture()),503,'CUSTOMER_SAVE_OUTCOME_UNKNOWN');expect(calls.save).toHaveBeenCalledTimes(1);expect(calls.lookup).not.toHaveBeenCalled();});
it('denies forged or unencrypted production transport and pre-dispatch cancellation',async()=>{const run=dispatch();await failure(await run(request(),{} as never));await failure(await run(request(),transportFixture({encrypted:false})));const controller=new AbortController();controller.abort();await failure(await run(request('context',{}, {},'POST',controller.signal),transportFixture()));expect(calls.csrf).not.toHaveBeenCalled();});
