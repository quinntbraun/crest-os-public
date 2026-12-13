import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
import {transportFixture} from '../support/transport';
vi.mock('server-only',()=>({}));
const calls=vi.hoisted(()=>({csrf:vi.fn(),admit:vi.fn(),verify:vi.fn(),context:vi.fn(),read:vi.fn(),write:vi.fn(),transaction:vi.fn()}));
vi.mock('../../src/security/session-request-guard.ts',()=>({createSessionCsrfVerifier:()=>calls.csrf}));
vi.mock('../../src/security/session-request-admission.ts',()=>({createSessionRequestAdmission:()=>calls.admit}));
vi.mock('../../src/security/session-lifecycle.ts',()=>({createSessionLifecycle:()=>({verify:calls.verify})}));
vi.mock('../../src/security/business-settings-context.ts',()=>({createBusinessSettingsContextReader:()=>calls.context}));
vi.mock('../../src/security/session-database.ts',()=>({financePreviewDatabase:()=>Object.assign(calls.read,{commandTransaction:calls.transaction})}));
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http.ts';
import {financeRuntimeFeatureNames} from '../../src/bookkeeping/finance-runtime-configuration.ts';
const origin='https://crest.example.com',businessId=randomUUID(),sessionId=randomUUID(),currentEpoch=randomUUID(),oldEpoch=randomUUID();
const reason='Synthetic confirmed absent financial attempt';
const config={origin,businessId,environment:'test' as const,ingress:{kind:'direct' as const},connectionString:'postgresql://owner@127.0.0.1/fixture'};
const flags=Object.fromEntries(financeRuntimeFeatureNames.filter(name=>name!=='periodClosing').map(name=>[name,true]));
const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0').update(sessionId).digest('base64url');
const cookie='__Host-crest_session='+randomBytes(32).toString('base64url');
const basic=[['refund-transfer-retire','refundTransferAdjustmentId'],['grouped-payment-recredit-retire','settlementId'],['payment-recredit-retire','recreditId'],
 ['collection-failure-retire','collectionFailureId'],['tip-return-retire','tipReturnId'],['excess-return-retire','excessReturnId'],['service-refund-retire','serviceRefundId'],
 ['invoice-credit-retire','invoiceCreditId'],['held-tip-retire','tipRealizationId'],['expense-post-retire','postedExpenseId'],['receipt-retire','paymentId']] as const;
type Case={route:string;reference:Record<string,string>;value:Record<string,unknown>;identity:string;configuration?:boolean};
const cases:Case[]=basic.map(([route,key])=>{
 const reference={operationId:randomUUID(),recoveryEpoch:oldEpoch,[key]:randomUUID()};
 return {route,reference,identity:key,value:{state:'retired',receipt:{schemaVersion:1,businessId,operationId:reference.operationId,[key]:reference[key],originalEpoch:oldEpoch,reviewEpoch:oldEpoch,reason}}};
});
const credit=cases.find(row=>row.route==='invoice-credit-retire')!;
cases.push({route:'paid-invoice-credit-retire',reference:{...credit.reference,unapplicationId:randomUUID()},identity:'invoiceCreditId',value:{}});
const paired=cases.at(-1)!;paired.value={...credit.value,receipt:{...(credit.value.receipt as object),unapplicationId:paired.reference.unapplicationId}};
const issue={operationId:randomUUID(),recoveryEpoch:oldEpoch,draftId:randomUUID(),revision:'1'};
cases.push({route:'invoice-issue-retire',reference:issue,identity:'draftId',value:{state:'retired',receipt:{schemaVersion:1,operationId:issue.operationId,originalEpoch:oldEpoch,reviewEpoch:oldEpoch,draftId:issue.draftId,draftRevision:'1',auditEventId:randomUUID()}}});
for(const [route,key]of [['channel-retire','channelId'],['mapping-retire','purpose'],['tax-retire',null],['retire','accountId']] as const){
 const reference:Record<string,string>={operationId:randomUUID(),recoveryEpoch:oldEpoch,expectedVersion:'0',...(key?{[key]:key==='purpose'?'service_revenue':randomUUID()}:{})};
 cases.push({route,reference,configuration:true,identity:key??'expectedVersion',value:{schemaVersion:1,state:'retired',operationId:reference.operationId,recoveryEpoch:oldEpoch,
  receipt:{schemaVersion:1,businessId,expectedVersion:'0',auditEventId:randomUUID(),reviewEpoch:oldEpoch,...(key?{[key]:reference[key]}:{})}}});
}
beforeEach(()=>{
 vi.resetAllMocks();calls.csrf.mockResolvedValue(sessionId);calls.admit.mockResolvedValue(true);
 calls.verify.mockResolvedValue({sessionId,actorId:randomUUID(),provider:{issuer:'https://provider.example.com/auth/v1',subject:randomUUID(),sessionId:randomUUID(),expiresAt:Date.now()+60_000}});
 calls.context.mockResolvedValue({forServer:()=>({recoveryEpoch:currentEpoch,writeState:'ready'})});calls.transaction.mockImplementation(work=>work(calls.write));
});
const run=(row:Case)=>createFinanceAccountHttp(config,'postgresql://finance@127.0.0.1/fixture',{} as never,{} as never,flags)(
 new Request(origin+financeAccountPrefix+row.route,{method:'POST',headers:{origin,'content-type':'application/json',cookie,'X-Crest-Edit-Binding':binding},
 body:JSON.stringify({reference:row.reference,reviewEpoch:currentEpoch,reason})}),transportFixture());
for(const row of cases){
 it(row.route+(row.configuration?' preserves its current-epoch retirement contract':' preserves a previously recorded retirement after the authority changes'),async()=>{
  const value=row.configuration?{...row.value,receipt:{...(row.value.receipt as object),reviewEpoch:currentEpoch}}:row.value;
  calls.write.mockResolvedValue(value);const response=await run(row);expect(response.status).toBe(200);expect(await response.json()).toEqual(value);
  expect(calls.write).toHaveBeenCalledOnce();expect(calls.write.mock.calls[0]?.[1][8]).toBe(currentEpoch);expect(calls.read).not.toHaveBeenCalled();
 });
 it(row.route+' refuses a malformed historical epoch without retrying',async()=>{
  calls.write.mockResolvedValue({...row.value,receipt:{...(row.value.receipt as object),reviewEpoch:'invalid'}});
  expect((await run(row)).status).toBe(503);expect(calls.write).toHaveBeenCalledOnce();
 });
 it(row.route+' refuses a mismatched identity without retrying',async()=>{
  calls.write.mockResolvedValue({...row.value,receipt:{...(row.value.receipt as object),[row.identity]:row.identity==='expectedVersion'?'1':randomUUID()}});
  expect((await run(row)).status).toBe(503);expect(calls.write).toHaveBeenCalledOnce();
 });
 it(row.route+' refuses an absent outcome without retrying',async()=>{
  calls.write.mockResolvedValue({state:'absent'});expect((await run(row)).status).toBe(503);expect(calls.write).toHaveBeenCalledOnce();
 });
 if(row.configuration)it(row.route+' refuses an impossible historical retirement response under its stricter SQL contract',async()=>{
  calls.write.mockResolvedValue(row.value);expect((await run(row)).status).toBe(503);expect(calls.write).toHaveBeenCalledOnce();
 });
}
