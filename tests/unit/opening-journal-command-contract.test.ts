import {describe,it,expect} from 'vitest';
import {parseOpeningJournalOperation,parseOpeningJournalApproval,parseOpeningJournalPosting,parseOpeningJournalRecovery,parseOpeningJournalDecision,parseOpeningJournalStatus} from '../../src/bookkeeping/opening-journal-command-contract.ts';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const approval={kind:'approval',reference:{operationId:id(1),recoveryEpoch:id(2),cutoverId:id(3)}};
const posting={kind:'posting',reference:{operationId:id(4),recoveryEpoch:id(2),approvalId:id(5)}};
const decision={d02:true,d12:true,evidence:{reference:'Synthetic reviewed source',sha256:'a'.repeat(64)},reason:'Approve the independently reviewed synthetic opening'};
describe('opening original command boundary',()=>{
 it('roundtrips normalized HTTP approval and posting outcomes without accepting another operation kind',()=>{
  const common={schemaVersion:1,businessId:id(7),approvalId:id(5),cutoverId:id(3),recoveryEpoch:id(2),sourceMaterialSha256:'a'.repeat(64),planSha256:'b'.repeat(64),auditEventId:id(6),completeOpening:false};
  const approved={...common,worksheetRevisionId:id(9),operationId:id(1),decision,approvedBy:id(8),approvedAt:'2026-06-01T00:00:00.000000Z',approvalRecorded:true,postingAuthorized:false,posted:false};
  const posted={...common,operationId:id(4),groupId:id(10),eventId:id(11),cutoverOn:'2026-06-01',cutoverAt:'2026-06-01T00:00:00.000000Z',timeZone:'UTC',postedBy:id(8),postedAt:'2026-06-01T00:01:00.000000Z',totalDebitCents:'50000',totalCreditCents:'50000',profitAndLossCents:'0',componentCount:2,posted:true,primaryCutoverRecorded:true,productionActivated:false};
  for(const[input,receipt]of[[approval,approved],[posting,posted]] as const){
   const operation=parseOpeningJournalOperation(input),http=parseOpeningJournalRecovery({state:'committed',receipt},id(7),operation,id(2),true);
   expect(parseOpeningJournalRecovery(JSON.parse(JSON.stringify(http)),id(7),operation,id(2),true)).toEqual(http);
   expect(()=>parseOpeningJournalRecovery({...http,kind:operation.kind==='approval'?'posting':'approval'},id(7),operation,id(2),true)).toThrow();
   expect(()=>parseOpeningJournalRecovery({...http,extra:true},id(7),operation,id(2),true)).toThrow();
   expect(()=>parseOpeningJournalRecovery({...http,receipt:{...receipt,operationId:id(12)}},id(7),operation,id(2),true)).toThrow();
  }
 });
 it('does not accept a bare recorded flag or a different business as opening status',()=>{
  expect(parseOpeningJournalStatus({schemaVersion:1,businessId:id(7),state:'not_recorded'},id(7)).state).toBe('not_recorded');
  expect(()=>parseOpeningJournalStatus({schemaVersion:1,businessId:id(8),state:'not_recorded'},id(7))).toThrow();
  expect(()=>parseOpeningJournalStatus({schemaVersion:1,businessId:id(7),state:'recorded',receipt:{posted:true}},id(7))).toThrow();
 });
 it('stores only a scoped original reference rather than financial payloads',()=>{
  expect(parseOpeningJournalOperation(approval)).toEqual(approval);expect(parseOpeningJournalOperation(posting)).toEqual(posting);
  expect(()=>parseOpeningJournalOperation({...approval,reason:'extra'})).toThrow();expect(()=>parseOpeningJournalOperation({...posting,reference:{...posting.reference,cutoverId:id(3)}})).toThrow();expect(()=>parseOpeningJournalOperation({...posting,kind:'approval'})).toThrow();
 });
 it('requires both explicit decisions and supporting records',()=>{
  expect(parseOpeningJournalDecision(decision)).toEqual(decision);
  for(const change of[{d02:false},{d12:null},{evidence:null},{reason:''},{extra:true}])expect(()=>parseOpeningJournalDecision({...decision,...change})).toThrow();
 });
 it('binds approval to the exact reviewed cutover and six source versions',()=>{
  const value={operation:approval,preparation:{versions:{worksheet:'1',receivables:'0',funds:'0',payables:'0',allocations:'0',details:'1'},cutoverId:id(3),reviews:[]},sourceMaterialSha256:'a'.repeat(64),planSha256:'b'.repeat(64),decision};
  expect(parseOpeningJournalApproval(value).preparation.cutoverId).toBe(id(3));expect(()=>parseOpeningJournalApproval({...value,preparation:{...value.preparation,cutoverId:id(9)}})).toThrow();
 });
 it('refuses odd, numeric or overflowing accounting period generations',()=>{
  const value={operation:posting,sourceMaterialSha256:'a'.repeat(64),planSha256:'b'.repeat(64),periodId:id(6),periodGeneration:'0',reason:'Post the approved synthetic opening'};
  expect(parseOpeningJournalPosting(value).periodGeneration).toBe('0');
  for(const periodGeneration of['1',0,'9223372036854775808'])expect(()=>parseOpeningJournalPosting({...value,periodGeneration})).toThrow();
 });
 it('keeps an absent request unresolved and refuses absent retirement responses',()=>{
  const operation=parseOpeningJournalOperation(approval);
  expect(parseOpeningJournalRecovery({state:'absent'},id(7),operation,id(2)).state).toBe('absent');expect(()=>parseOpeningJournalRecovery({state:'absent'},id(7),operation,id(2),true)).toThrow();
 });
 it('binds retirement to the entire original identity and preserves its historic epoch',()=>{
  const operation=parseOpeningJournalOperation(approval),receipt={schemaVersion:1,state:'retired',businessId:id(7),operation,reviewEpoch:id(8),auditEventId:id(9)};
  expect(parseOpeningJournalRecovery({state:'retired',receipt},id(7),operation,id(10),true).state).toBe('retired');
  for(const change of[{businessId:id(8)},{operation:posting},{operation:{...approval,reference:{...approval.reference,cutoverId:id(9)}}},{auditEventId:'bad'}])expect(()=>parseOpeningJournalRecovery({state:'retired',receipt:{...receipt,...change}},id(7),operation,id(10),true)).toThrow();
 });
 it('does not accept a bare committed flag as proof of recorded balances',()=>{
  expect(()=>parseOpeningJournalRecovery({state:'committed',receipt:{posted:true}},id(7),parseOpeningJournalOperation(posting),id(2))).toThrow();
 });
});
