import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerFundingCorrectionResult} from '../../src/bookkeeping/owner-funding-correction-contract.ts';
import {parseOwnerFundingRestorationResult} from '../../src/bookkeeping/owner-funding-restoration-contract.ts';
import {retireOwnerFundingCorrection,lookupOwnerFundingCorrection} from '../../src/bookkeeping/owner-funding-correction-command.ts';
import {retireOwnerFundingRestoration,lookupOwnerFundingRestoration} from '../../src/bookkeeping/owner-funding-restoration-command.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),review=id(2),reason='Synthetic fresh review of absent original save';
const common={operationId:id(3),recoveryEpoch:id(4),correctionId:id(5)},forward={...common,obligationId:id(6)},inverse={...common,contributionId:null as string|null};
const auth=()=>[Buffer.alloc(32),id(7),id(8),'synthetic',id(9),id(10),new Date(),business];
function retired(restoration=false,contributionId:string|null=null){return {state:'retired',receipt:{schemaVersion:1,kind:restoration?'obligation_to_contribution':'contribution_to_obligation',businessId:business,operationId:common.operationId,correctionId:common.correctionId,...(restoration?{contributionId}:{obligationId:forward.obligationId}),originalEpoch:common.recoveryEpoch,reviewEpoch:review,reason}};}
it('binds permanent absent-save records to the exact original identities and epochs',()=>{
 for(const restoration of [false,true]){
  const parse=(raw:unknown)=>restoration?parseOwnerFundingRestorationResult(raw,business,inverse):parseOwnerFundingCorrectionResult(raw,business,forward);
  const parsed=parse(retired(restoration));expect(parsed.state).toBe('retired');expect(Object.isFrozen(parsed)).toBe(true);if(parsed.state==='retired')expect(Object.isFrozen(parsed.receipt)).toBe(true);
  for(const key of ['businessId','operationId','correctionId','originalEpoch','kind','schemaVersion','reviewEpoch','reason']){const raw=retired(restoration);Object.assign(raw.receipt,{[key]:key==='reason'?' ':key==='reviewEpoch'?'invalid':id(90)});expect(()=>parse(raw)).toThrow();}
  const extra=retired(restoration);Object.assign(extra.receipt,{posted:true});expect(()=>parse(extra)).toThrow();
 }
 expect(()=>parseOwnerFundingCorrectionResult(retired(false),business,{...forward,obligationId:id(98)})).toThrow();
 expect(()=>parseOwnerFundingRestorationResult(retired(true,id(98)),business,inverse)).toThrow();
 expect(parseOwnerFundingRestorationResult(retired(true,id(98)),business,{...inverse,contributionId:id(98)}).state).toBe('retired');
});
it('dispatches a fresh review separately from the old operation epoch without retry',async()=>{
 for(const restoration of [false,true]){
  const query=vi.fn(async()=>retired(restoration));
  if(restoration)await retireOwnerFundingRestoration(query,auth(),business,review,inverse,reason);else await retireOwnerFundingCorrection(query,auth(),business,review,forward,reason);
  expect(query).toHaveBeenCalledTimes(1);const [sql,args]=query.mock.calls[0] as unknown as [string,unknown[]];expect(sql).toContain(restoration?'retire_fictional_owner_funding_restoration':'retire_fictional_owner_funding_correction');expect(args.slice(8)).toEqual([review,common.operationId,common.recoveryEpoch,common.correctionId,restoration?null:forward.obligationId,reason]);
 }
});
it('retains an earlier retirement review epoch rather than rewriting historical evidence',async()=>{
 const old=retired();old.receipt.reviewEpoch=id(88);await expect(retireOwnerFundingCorrection(async()=>old,auth(),business,review,forward,reason)).resolves.toEqual(old);
});
it('looks up the retained outcome without issuing a write',async()=>{
 for(const restoration of [false,true]){const query=vi.fn(async()=>retired(restoration));if(restoration)await lookupOwnerFundingRestoration(query,auth(),business,inverse);else await lookupOwnerFundingCorrection(query,auth(),business,forward);expect(query).toHaveBeenCalledTimes(1);expect((query.mock.calls[0] as unknown as [string])[0]).toContain('lookup_fictional_owner_funding');}
});
it('rejects invalid authority or reasons before dispatch and never accepts absent retirement',async()=>{
 const query=vi.fn();
 await expect(retireOwnerFundingCorrection(query,auth(),business,'invalid',forward,reason)).rejects.toThrow();await expect(retireOwnerFundingRestoration(query,auth(),business,review,inverse,' ')).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 await expect(retireOwnerFundingCorrection(async()=>({state:'absent'}),auth(),business,review,forward,reason)).rejects.toThrow();
 await expect(retireOwnerFundingRestoration(async()=>({state:'absent'}),auth(),business,review,inverse,reason)).rejects.toThrow();
});
