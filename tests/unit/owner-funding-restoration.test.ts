import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerFundingRestorationInput,parseOwnerFundingRestorationResult} from '../../src/bookkeeping/owner-funding-restoration-contract.ts';
import {postOwnerFundingRestoration,lookupOwnerFundingRestoration} from '../../src/bookkeeping/owner-funding-restoration-command.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(99),reference={operationId:id(1),recoveryEpoch:id(2),correctionId:id(3),contributionId:null as string|null};
function input(){return {reference:{...reference},actualOn:'2026-06-13',contributionMappingId:null as string|null,selectedSlices:[{obligationId:id(4),offsetCents:'1',cents:'2'}],evidence:{reference:'Synthetic original owner payable classification correction',sha256:'a'.repeat(64)},reason:'Synthetic explicit restoration of original contribution',confirmed:true};}
function result(){const sent=input();return {state:'committed',receipt:{schemaVersion:2,kind:'obligation_to_contribution',businessId:business,operationId:id(1),correctionId:id(3),ownerId:id(9),eventId:id(10),actualOn:sent.actualOn,cents:'2',contributionAccountId:id(7),payableAccountId:id(8),contributionId:null as string|null,contributionMappingId:null as string|null,newContributionCents:'0',selectedSlices:sent.selectedSlices,evidence:sent.evidence,reason:sent.reason,confirmed:true,restoredSlices:[{movementId:id(20),originalMovementId:id(21),contributionLotId:id(22),offsetCents:'41',cents:'2',obligationId:id(4),obligationOffsetCents:'1'}]}};}
const auth=()=>[Buffer.alloc(32),id(30),id(9),'synthetic',id(31),id(32),new Date(),business];
it('restores the original slice without a fabricated new contribution',()=>{
 const parsed=parseOwnerFundingRestorationResult(result(),business,reference);expect(parsed.state).toBe('committed');if(parsed.state==='committed'){expect(parsed.receipt.contributionId).toBeNull();expect(parsed.receipt.newContributionCents).toBe('0');expect(Object.isFrozen(parsed.receipt.restoredSlices[0])).toBe(true);}
 const bad=result();bad.receipt.contributionId=id(98);expect(()=>parseOwnerFundingRestorationResult(bad,business,reference)).toThrow();
});
it('supports a direct obligation contribution with a reviewed new identity and mapping',()=>{
 const sent=input();sent.reference.contributionId=id(50);sent.contributionMappingId=id(51);expect(parseOwnerFundingRestorationInput(sent).reference.contributionId).toBe(id(50));
 const raw=result();raw.receipt.contributionId=id(50);raw.receipt.contributionMappingId=id(51);raw.receipt.newContributionCents='2';raw.receipt.restoredSlices=[];
 expect(parseOwnerFundingRestorationResult(raw,business,sent.reference)).toMatchObject({state:'committed',receipt:{newContributionCents:'2',restoredSlices:[]}});
});
it('conserves a mixed original restoration and newly classified contribution',()=>{
 const raw=result(),ref={...reference,contributionId:id(50)};raw.receipt.contributionId=id(50);raw.receipt.contributionMappingId=id(51);raw.receipt.newContributionCents='1';raw.receipt.restoredSlices[0]!.cents='1';expect(()=>parseOwnerFundingRestorationResult(raw,business,ref)).not.toThrow();
 raw.receipt.newContributionCents='2';expect(()=>parseOwnerFundingRestorationResult(raw,business,ref)).toThrow();
});
it('rejects overlap, foreign obligations and unselected obligation offsets',()=>{
 const overlap=result();overlap.receipt.restoredSlices.push({...overlap.receipt.restoredSlices[0]!,movementId:id(23)});expect(()=>parseOwnerFundingRestorationResult(overlap,business,reference)).toThrow();
 const foreign=result();foreign.receipt.restoredSlices[0]!.obligationId=id(98);expect(()=>parseOwnerFundingRestorationResult(foreign,business,reference)).toThrow();
 const outside=result();outside.receipt.restoredSlices[0]!.obligationOffsetCents='0';expect(()=>parseOwnerFundingRestorationResult(outside,business,reference)).toThrow();
});
it('requires confirmation and consistent nullable constructor fields',()=>{
 expect(()=>parseOwnerFundingRestorationInput({...input(),confirmed:false})).toThrow();expect(()=>parseOwnerFundingRestorationInput({...input(),contributionMappingId:id(51)})).toThrow();
 expect(()=>parseOwnerFundingRestorationInput({...input(),selectedSlices:[...input().selectedSlices,...input().selectedSlices]})).toThrow();
});
it('dispatches one sealed request and refuses a mismatched response mapping',async()=>{
 const query=vi.fn(async()=>result());await expect(postOwnerFundingRestoration(query,auth(),business,reference.recoveryEpoch,input())).resolves.toMatchObject({state:'committed'});expect(query).toHaveBeenCalledTimes(1);
 const call=query.mock.calls[0] as unknown as [string,unknown[]];expect(call[0]).toContain('correct_fictional_owner_payable_to_contribution');expect(call[1].slice(8,14)).toEqual([id(2),id(1),id(3),null,null,'2026-06-13']);
 const sent=input();sent.reference.contributionId=id(50);sent.contributionMappingId=id(51);const raw=result();raw.receipt.contributionId=id(50);raw.receipt.contributionMappingId=id(52);raw.receipt.newContributionCents='2';raw.receipt.restoredSlices=[];await expect(postOwnerFundingRestoration(async()=>raw,auth(),business,id(2),sent)).rejects.toThrow();
});
it('reads an uncertain original outcome without retrying the write',async()=>{
 const query=vi.fn(async()=>({state:'absent'}));await expect(lookupOwnerFundingRestoration(query,auth(),business,reference)).resolves.toEqual({state:'absent'});expect(query).toHaveBeenCalledTimes(1);
 const call=query.mock.calls[0] as unknown as [string,unknown[]];expect(call[0]).toContain('lookup_fictional_owner_funding_restoration');await expect(postOwnerFundingRestoration(async()=>({state:'absent'}),auth(),business,id(2),input())).rejects.toThrow();
});
