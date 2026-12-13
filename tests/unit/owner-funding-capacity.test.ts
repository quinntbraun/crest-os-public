import {describe,it,expect} from 'vitest';
import {verifyOwnerFundingCapacity} from '../../src/bookkeeping/owner-funding-capacity.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const evidence={reference:'Synthetic original funding classification evidence',sha256:'a'.repeat(64)};
function root(n:number,kind='contribution',cents='100',extra:Record<string,unknown>={}){return {id:id(n),eventId:id(1000+n),effectiveOn:'2026-06-01',sequence:String(n),ownerId:id(900),kind,sourceId:id(2000+n),cents,...extra};}
const slice=(originId:number,offsetCents='0',cents='10')=>({originId:id(originId),offsetCents,cents});
function action(n:number,kind:string,slices:ReturnType<typeof slice>[],resultOriginId:number|null=null,extra:Record<string,unknown>={}){return {id:id(n),eventId:id(1000+n),effectiveOn:'2026-06-02',sequence:String(n),ownerId:id(900),kind,slices,...(kind==='to_obligation'||kind==='to_contribution'?{resultOriginId:resultOriginId===null?null:id(resultOriginId),evidence,reason:'Synthetic explicit correction of original classification'}:{}),...extra};}
function ledger(events:unknown[]){return {businessId:id(999),throughOn:'2026-06-30',contributionAccountId:id(310),obligationAccountId:id(235),events};}
const verify=(events:unknown[])=>verifyOwnerFundingCapacity(ledger(events));

describe('shared owner contribution and obligation capacity',()=>{
 it('shares original contribution ranges between capital returns and conversion to payable',()=>{
  const result=verify([root(1),action(2,'capital_return',[slice(1,'0','20')]),action(3,'to_obligation',[slice(1,'20','50')],30)]);
  expect(result.contributions[0]).toMatchObject({originalCents:'100',availableCents:'30',returnedCents:'20',convertedCents:'50'});expect(result.unpaidObligationCents).toBe('50');
  expect(result.corrections[0]).toMatchObject({cents:'50',debitAccountId:id(310),creditAccountId:id(235),createdOriginId:id(30)});
  expect(()=>verify([root(1),action(3,'to_obligation',[slice(1,'20','50')],30),action(4,'capital_return',[slice(1,'20','10')])])).toThrow();
 });
 it('restores exact original contribution slices after partial reimbursement without creating another lot',()=>{
  const events=[root(1),action(2,'to_obligation',[slice(1,'20','50')],20),action(3,'reimbursement',[slice(20,'0','10')]),action(4,'to_contribution',[slice(20,'10','30')])],result=verify(events);
  expect(result.contributions).toHaveLength(1);expect(result.contributions[0]).toMatchObject({availableCents:'80',convertedCents:'20'});expect(result.unpaidObligationCents).toBe('10');
  expect(result.corrections[1]).toMatchObject({debitAccountId:id(235),creditAccountId:id(310),createdOriginId:null,restoredSlices:[slice(1,'30','30')]});
  expect(()=>verify([...events,action(5,'to_contribution',[slice(20,'10','30')])])).toThrow();
  expect(()=>verify([...events.slice(0,3),action(4,'to_contribution',[slice(20,'0','10')])])).toThrow();
 });
 it('does not allow an extra contribution lot when reversing a conversion',()=>{
  expect(()=>verify([root(1),action(2,'to_obligation',[slice(1)],20),action(3,'to_contribution',[slice(20)],30)])).toThrow();
 });
 it('creates a linked contribution only for the still-unpaid direct obligation portion',()=>{
  const result=verify([root(1,'obligation'),action(2,'reimbursement',[slice(1,'0','20')]),action(3,'to_contribution',[slice(1,'20','40')],30)]);
  expect(result.unpaidObligationCents).toBe('40');expect(result.availableContributionCents).toBe('40');
  expect(result.contributions[0]!.source).toMatchObject({kind:'obligation_reclassification',id:id(3),slices:[slice(1,'20','40')]});
  expect(()=>verify([root(1,'obligation'),action(2,'to_contribution',[slice(1)])])).toThrow();
 });
 it('can restore converted capital and reclassify a direct obligation in one balanced correction',()=>{
  const result=verify([root(1,'contribution','10'),root(2,'obligation','10'),action(3,'to_obligation',[slice(1)],30),action(4,'to_contribution',[slice(30),slice(2)],40)]);
  expect(result.availableContributionCents).toBe('20');expect(result.unpaidObligationCents).toBe('0');expect(result.contributions).toHaveLength(2);expect(result.contributions[1]!.originalCents).toBe('10');expect(result.corrections[1]).toMatchObject({cents:'20',restoredSlices:[slice(1)],createdOriginId:id(40)});
 });
 it('restores a range spanning multiple original contribution sources using the original offsets',()=>{
  const result=verify([root(1),root(2),action(3,'to_obligation',[slice(1,'40','20'),slice(2,'70','30')],30),action(4,'to_contribution',[slice(30,'10','30')])]);
  expect(result.corrections[1]!.restoredSlices).toEqual([slice(1,'50','10'),slice(2,'70','20')]);expect(result.availableContributionCents).toBe('180');
 });
 it('allows later return of a restored range while keeping all original capital conserved',()=>{
  const result=verify([root(1),action(2,'to_obligation',[slice(1,'0','50')],20),action(3,'to_contribution',[slice(20,'10','20')]),action(4,'capital_return',[slice(1,'10','10')])]);
  expect(result.contributions[0]).toMatchObject({originalCents:'100',availableCents:'60',returnedCents:'10',convertedCents:'30'});
 });
 it('rejects overlapping selections within a single correction without changing the supplied source',()=>{
  const source=ledger([root(1),action(2,'to_obligation',[slice(1,'0','20'),slice(1,'10','20')],20)]),before=structuredClone(source);
  expect(()=>verifyOwnerFundingCapacity(source)).toThrow();expect(source).toEqual(before);
 });
 it('rejects foreign-owner capacity and a source that does not exist at the economic boundary',()=>{
  expect(()=>verify([root(1),action(2,'to_obligation',[slice(1)],20,{ownerId:id(901)})])).toThrow();
  expect(()=>verify([root(1,'contribution','100',{effectiveOn:'2026-06-03'}),action(2,'to_obligation',[slice(1)],20)])).toThrow();
  expect(()=>verify([action(2,'reimbursement',[slice(1)])])).toThrow();
 });
 it('does not count the same original funding source as both contribution and obligation',()=>{
  expect(()=>verify([root(1),root(2,'obligation','100',{sourceId:id(2001)})])).toThrow();
  expect(()=>verify([root(1),root(2,'obligation','100',{eventId:id(1001)})])).toThrow();
 });
 it('preserves exact aggregate cents above int64 while bounding individual origins and postings',()=>{
  const maximum='9223372036854775807',result=verify([root(1,'contribution',maximum),root(2,'contribution',maximum)]);
  expect(result.availableContributionCents).toBe('18446744073709551614');
  expect(()=>verify([root(1,'contribution',maximum),root(2,'contribution',maximum),action(3,'to_obligation',[slice(1,'0',maximum),slice(2,'0','1')],30)])).toThrow();
 });
 it.each(['0','-1','01','9223372036854775808'])('rejects invalid contribution cents %s',amount=>{expect(()=>verify([root(1,'contribution',amount)])).toThrow();});
 it('copies and freezes its evidence and retains explicit limitations',()=>{
  const originalEvidence={...evidence},source=ledger([root(1),action(2,'to_obligation',[slice(1)],20,{evidence:originalEvidence})]),result=verifyOwnerFundingCapacity(source);source.events.length=0;originalEvidence.reference='Synthetic changed caller evidence';
  expect(result.contributions).toHaveLength(1);expect(result.corrections[0]!.evidence.reference).toBe('Synthetic original funding classification evidence');expect(Object.isFrozen(result.corrections[0]!.restoredSlices)).toBe(true);
  expect(result).toMatchObject({suppliedCapacityVerified:true,sourceAuthorizationVerified:false,journalPostingVerified:false,cashAvailabilityVerified:false,completeOwnerFundingHistoryVerified:false,postingAuthorized:false});
 });
 it('accepts the same bounded evidence reference as the correction command',()=>{
  const reference='R'.repeat(1000),result=verify([root(1),action(2,'to_obligation',[slice(1)],20,{evidence:{...evidence,reference}})]);expect(result.corrections[0]!.evidence.reference).toBe(reference);
  expect(()=>verify([root(1),action(2,'to_obligation',[slice(1)],20,{evidence:{...evidence,reference:reference+'R'}})])).toThrow();
 });
});
