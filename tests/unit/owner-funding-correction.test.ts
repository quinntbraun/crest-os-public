import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerFundingCorrectionInput,parseOwnerFundingCorrectionResult} from '../../src/bookkeeping/owner-funding-correction-contract.ts';
import {postOwnerFundingCorrection,lookupOwnerFundingCorrection} from '../../src/bookkeeping/owner-funding-correction-command.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(99),reference={operationId:id(1),recoveryEpoch:id(2),correctionId:id(3),obligationId:id(4)};
function input(){return {reference:{...reference},actualOn:'2026-06-08',payableMappingId:id(5),selectedSlices:[{contributionLotId:id(6),offsetCents:'2',cents:'42'}],evidence:{reference:'Synthetic original classification error and actual obligation',sha256:'a'.repeat(64)},reason:'Synthetic explicit original funding correction',confirmed:true};}
function committed(){const sent=input();return {state:'committed',receipt:{schemaVersion:1,kind:'contribution_to_obligation',businessId:business,operationId:reference.operationId,correctionId:reference.correctionId,ownerId:id(9),eventId:id(10),actualOn:sent.actualOn,cents:'42',contributionAccountId:id(7),payableMappingId:sent.payableMappingId,payableAccountId:id(8),obligationId:reference.obligationId,selectedSlices:sent.selectedSlices,evidence:sent.evidence,reason:sent.reason,confirmed:true}};}
const auth=()=>[Buffer.alloc(32),id(20),id(9),'synthetic',id(21),id(22),new Date(),business];

it('copies exact contribution selections and requires explicit confirmation',()=>{
 const original=input(),parsed=parseOwnerFundingCorrectionInput(original);original.selectedSlices[0]!.cents='1';expect(parsed.selectedSlices[0]!.cents).toBe('42');expect(Object.isFrozen(parsed.selectedSlices[0])).toBe(true);
 expect(()=>parseOwnerFundingCorrectionInput({...input(),confirmed:false})).toThrow();expect(()=>parseOwnerFundingCorrectionInput({...input(),selectedSlices:[...input().selectedSlices,...input().selectedSlices]})).toThrow();
});
it('refuses overlarge aggregate amounts and extra input fields',()=>{
 expect(()=>parseOwnerFundingCorrectionInput({...input(),selectedSlices:[{contributionLotId:id(6),offsetCents:'0',cents:'9223372036854775807'},{contributionLotId:id(60),offsetCents:'0',cents:'1'}]})).toThrow();
 expect(()=>parseOwnerFundingCorrectionInput({...input(),automaticContribution:true})).toThrow();
});
it('binds receipts to the requested business, operation, correction and obligation',()=>{
 for(const field of ['businessId','operationId','correctionId','obligationId'] as const){const raw=committed();raw.receipt[field]=id(98);expect(()=>parseOwnerFundingCorrectionResult(raw,business,reference)).toThrow();}
 const raw=committed();raw.receipt.cents='43';expect(()=>parseOwnerFundingCorrectionResult(raw,business,reference)).toThrow();
});
it('posts one sealed request and verifies the reviewed mapping and original selections',async()=>{
 const query=vi.fn(async()=>committed()),result=await postOwnerFundingCorrection(query,auth(),business,reference.recoveryEpoch,input());expect(result.state).toBe('committed');expect(query).toHaveBeenCalledTimes(1);
 const call=query.mock.calls[0] as unknown as [string,unknown[]];expect(call[0]).toContain('correct_fictional_contribution_to_owner_payable');expect(call[1].slice(8,14)).toEqual([reference.recoveryEpoch,reference.operationId,reference.correctionId,reference.obligationId,id(5),'2026-06-08']);expect(call[1][14]).toBe(JSON.stringify(input().selectedSlices));
 const changed=committed();changed.receipt.payableMappingId=id(95);await expect(postOwnerFundingCorrection(async()=>changed,auth(),business,reference.recoveryEpoch,input())).rejects.toThrow();
});
it('does not dispatch unconfirmed funding or a mismatched recovery epoch',async()=>{
 const query=vi.fn();await expect(postOwnerFundingCorrection(query,auth(),business,id(98),input())).rejects.toThrow();await expect(postOwnerFundingCorrection(query,auth(),business,reference.recoveryEpoch,{...input(),confirmed:false})).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it('retains the submitted snapshot if the caller changes its draft while waiting',async()=>{
 const draft=input();let resolve!:(value:unknown)=>void;const query=vi.fn(()=>new Promise<unknown>(done=>{resolve=done;})),pending=postOwnerFundingCorrection(query,auth(),business,reference.recoveryEpoch,draft);
 draft.reason='Synthetic caller changed its draft';draft.selectedSlices[0]!.cents='1';resolve(committed());await expect(pending).resolves.toMatchObject({state:'committed',receipt:{cents:'42',reason:input().reason}});
});
it('looks up the original outcome without posting or inventing success',async()=>{
 const query=vi.fn(async()=>({state:'absent'}));await expect(lookupOwnerFundingCorrection(query,auth(),business,reference)).resolves.toEqual({state:'absent'});expect(query).toHaveBeenCalledTimes(1);
 const call=query.mock.calls[0] as unknown as [string,unknown[]];expect(call[0]).toContain('lookup_fictional_owner_funding_correction');expect(call[1].slice(8)).toEqual([reference.recoveryEpoch,reference.operationId,reference.correctionId]);
 await expect(postOwnerFundingCorrection(async()=>({state:'absent'}),auth(),business,reference.recoveryEpoch,input())).rejects.toThrow();
});
