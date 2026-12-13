import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({csrf:vi.fn(),read:vi.fn(),write:vi.fn(),transaction:vi.fn(),context:vi.fn(),admit:vi.fn(),verify:vi.fn()}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(mock.read,{commandTransaction:mock.transaction}),productionFinanceDatabase:()=>Object.assign(mock.read,{commandTransaction:mock.transaction})}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>mock.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>mock.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:mock.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>mock.context}));
import {createFinanceAccountHttp} from '../../src/bookkeeping/finance-account-http';
import {SessionAvailabilityError} from '../../src/security/session-availability-error';
import {transportFixture} from '../support/transport';
const config={origin:'https://crest.example.com',environment:'test' as const,ingress:{kind:'direct' as const},businessId:'10000000-0000-4000-8000-000000000001',connectionString:'postgresql://web:synthetic@127.0.0.1/crest_migrate_0000000000000000'};
beforeEach(()=>{vi.resetAllMocks();});
const sessionId='10000000-0000-4000-8000-000000000002';
async function request(route='context',body:object={}){
 const dispatch=createFinanceAccountHttp(config,'postgresql://finance:synthetic@127.0.0.1/crest_migrate_0000000000000000',{} as never,{} as never,{});
 const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(config.businessId).update('\0').update(sessionId).digest('base64url');
 return dispatch(new Request(config.origin+'/api/business/finance-accounts/'+route,{method:'POST',headers:{origin:config.origin,'content-type':'application/json','x-crest-edit-binding':binding,cookie:'__Host-crest_session='+randomBytes(32).toString('base64url')},body:JSON.stringify(body)}),transportFixture());
}
it('reports known pre-command session unavailability without advertising capabilities or running a command',async()=>{
 mock.csrf.mockRejectedValue(new SessionAvailabilityError());const response=await request();
 expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_REQUEST_FAILED'});
 expect(response.headers.get('cache-control')).toContain('no-store');expect(response.headers.has('X-Crest-Edit-Binding')).toBe(false);
 expect(mock.admit).not.toHaveBeenCalled();expect(mock.transaction).not.toHaveBeenCalled();expect(mock.context).not.toHaveBeenCalled();
});
it.each(['synthetic private database detail','SESSION_TEMPORARILY_UNAVAILABLE'])('does not turn an untyped refusal into availability: %s',async message=>{
 mock.csrf.mockRejectedValue(Error(message));const response=await request();expect(response.status).toBe(400);
 expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_REQUEST_FAILED'});expect(mock.transaction).not.toHaveBeenCalled();
});
function verified(){mock.csrf.mockResolvedValue(sessionId);mock.admit.mockResolvedValue(true);mock.verify.mockResolvedValue({sessionId,actorId:randomUUID(),provider:{issuer:'https://provider.example.com/auth/v1',subject:randomUUID(),sessionId:randomUUID(),expiresAt:Date.now()+60000}});}
it('preserves an unknown command outcome after handoff instead of relabeling it as a pre-command outage',async()=>{
 verified();mock.transaction.mockImplementation(work=>work(mock.write));mock.write.mockRejectedValue(new SessionAvailabilityError());
 const response=await request('save',{reference:{operationId:randomUUID(),recoveryEpoch:randomUUID(),accountId:randomUUID(),expectedVersion:'1'},draft:{identity:null,name:'Synthetic retained account',active:true,reason:'Synthetic reviewed account correction'}});
 expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'});expect(mock.write).toHaveBeenCalledOnce();expect(mock.transaction).toHaveBeenCalledOnce();
});
it('does not run a financial command when session verification is unavailable',async()=>{
 verified();mock.verify.mockRejectedValue(new SessionAvailabilityError());
 const response=await request('list',{afterCode:null,includeArchived:false});expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'FINANCE_ACCOUNT_REQUEST_FAILED'});expect(mock.read).not.toHaveBeenCalled();expect(mock.transaction).not.toHaveBeenCalled();
});
