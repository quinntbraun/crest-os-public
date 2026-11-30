import {describe,it,expect} from 'vitest';
import {parseOpeningAccountReviews,parseOpeningJournalWorkspace,parseOpeningJournalPreview} from '../../src/bookkeeping/opening-journal-workspace-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const evidence={reference:'Synthetic independent records',sha256:'a'.repeat(64)};
const versions={worksheet:'1',receivables:'0',funds:'0',payables:'0',allocations:'0',details:'1'};
const request={versions,cutoverId:id(3),reviews:[]};
function preview(){return {schemaVersion:1,businessId:id(1),cutoverId:id(3),versions,sourceMaterialSha256:'a'.repeat(64),planSha256:'b'.repeat(64),componentsSha256:'c'.repeat(64),componentCount:2,totalDebitCents:'9007199254740993',totalCreditCents:'9007199254740993',zeroEffect:false,rows:[{accountId:id(4),code:'1000',name:'Synthetic bank',debitCents:'0',creditCents:'9007199254740993',sourceLines:1},{accountId:id(5),code:'3000',name:'Opening equity',debitCents:'9007199254740993',creditCents:'0',sourceLines:1}],negativeAccountIds:[id(4)]};}
describe('opening account review trust boundary',()=>{
 it('keeps exact large negative balances and immutable evidence',()=>{
  const rows=parseOpeningAccountReviews([{accountId:id(4),state:'verified',netDebitCents:'-9007199254740993',evidence}]);
  expect(rows[0]!.netDebitCents).toBe('-9007199254740993');expect(Object.isFrozen(rows[0]!.evidence)).toBe(true);
 });
 it.each(['9223372036854775808','-9223372036854775808','01','-0','1.2'])('refuses invalid or overflowing review amount %s',netDebitCents=>expect(()=>parseOpeningAccountReviews([{accountId:id(4),state:'verified',netDebitCents,evidence}])).toThrow());
 it('requires evidence, explicit state, and unique accounts',()=>{
  const row={accountId:id(4),state:'verified_zero',netDebitCents:'0',evidence};
  expect(()=>parseOpeningAccountReviews([row,row])).toThrow();expect(()=>parseOpeningAccountReviews([{...row,evidence:null}])).toThrow();expect(()=>parseOpeningAccountReviews([{...row,state:'unknown'}])).toThrow();expect(()=>parseOpeningAccountReviews([{...row,netDebitCents:'1'}])).toThrow();
 });
 it('refuses workspace scope substitution and extra fields',()=>{
  const empty={schemaVersion:1,businessId:id(1),recoveryEpoch:id(2),state:'needs_worksheet'};
  expect(parseOpeningJournalWorkspace(empty,id(1),id(2)).state).toBe('needs_worksheet');
  expect(()=>parseOpeningJournalWorkspace(empty,id(9),id(2))).toThrow();expect(()=>parseOpeningJournalWorkspace(empty,id(1),id(9))).toThrow();expect(()=>parseOpeningJournalWorkspace({...empty,posted:true},id(1),id(2))).toThrow();
 });
 it('conserves gross balanced totals without Number rounding',()=>{
  const parsed=parseOpeningJournalPreview(preview(),id(1),request);expect(parsed.totalDebitCents).toBe('9007199254740993');expect(parsed.rows[0]!.creditCents).toBe('9007199254740993');
 });
 it('refuses modified totals, source versions, cutover, warning scope and duplicate accounts',()=>{
  const cases=[(v:ReturnType<typeof preview>)=>{v.rows[0]!.creditCents='9007199254740992';},(v:ReturnType<typeof preview>)=>{v.versions={...versions,details:'2'};},(v:ReturnType<typeof preview>)=>{v.cutoverId=id(9);},(v:ReturnType<typeof preview>)=>{v.negativeAccountIds=[id(9)];},(v:ReturnType<typeof preview>)=>{v.rows[1]!.accountId=id(4);}];
  for(const mutate of cases){const value=preview();mutate(value);expect(()=>parseOpeningJournalPreview(value,id(1),request)).toThrow();}
 });
 it('requires truly empty rows and components for zero effect',()=>{
  const value={...preview(),totalDebitCents:'0',totalCreditCents:'0',zeroEffect:true,rows:[],negativeAccountIds:[],componentCount:0};
  expect(parseOpeningJournalPreview(value,id(1),request).zeroEffect).toBe(true);expect(()=>parseOpeningJournalPreview({...value,componentCount:1},id(1),request)).toThrow();
 });
});
