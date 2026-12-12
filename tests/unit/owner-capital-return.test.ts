import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerCapitalReturnInput,parseOwnerCapitalReturnResult} from '../../src/bookkeeping/owner-capital-return-contract';
import {saveOwnerCapitalReturn} from '../../src/bookkeeping/owner-capital-return-command';
import {parseOwnerRepaymentResult} from '../../src/bookkeeping/owner-repayment-contract';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const business=id(1),reference={operationId:id(2),recoveryEpoch:id(3),settlementId:id(4)},custodySlices=[{lotId:id(5),offsetCents:'0',cents:'100'}],contributionSlices=[{contributionLotId:id(6),offsetCents:'0',cents:'100'}],evidence={reference:'Synthetic capital return approval',sha256:'c'.repeat(64)},input={reference,channelId:id(7),channelVersion:'1',actualOn:'2026-06-04',flow:'external',custodySlices,contributionSlices,evidence,reason:'Synthetic actual reimbursement',externalIdentity:{namespace:'Repayment',id:'Synthetic-1',rawReference:'Synthetic paid owner obligation'}};
 const wire={state:'committed',receipt:{schemaVersion:2,kind:'capital_return',businessId:business,settlementId:reference.settlementId,eventId:id(8),channelVersionId:id(9),ownerId:id(10),mappingId:id(11),accountId:id(12),actualOn:input.actualOn,cents:'100',flow:input.flow,evidence,reason:input.reason,externalEvidenceId:id(13) as string|null,custody:{movementId:id(14),selectedSlices:structuredClone(custodySlices)},contributions:structuredClone(contributionSlices)}};
 return {business,reference,input,wire,args:['hash',id(15),id(16),'issuer',id(17),id(18),'deadline',business]};
}
it('requires equal explicitly selected custody and available-contribution portions',()=>{
 const f=fixture();expect(parseOwnerCapitalReturnInput(f.input).contributionSlices).toHaveLength(1);expect(Object.isFrozen(parseOwnerCapitalReturnResult(f.wire,f.business,f.reference))).toBe(true);
 f.input.contributionSlices[0]!.cents='99';expect(()=>parseOwnerCapitalReturnInput(f.input)).toThrow();
});
it('keeps capital returns distinct from repayment acknowledgments',()=>{
 const f=fixture();expect(()=>parseOwnerRepaymentResult(f.wire,f.business,f.reference)).toThrow();
 f.wire.receipt.kind='reimbursement';expect(()=>parseOwnerCapitalReturnResult(f.wire,f.business,f.reference)).toThrow();
});
it.each(['overlap','gross','origin','evidence','owner','external','extra'])('refuses a forged capital return %s',kind=>{
 const f=fixture(),r=f.wire.receipt;if(kind==='overlap')r.contributions=[{contributionLotId:id(6),offsetCents:'0',cents:'50'},{contributionLotId:id(6),offsetCents:'25',cents:'50'}];
 if(kind==='gross')r.cents='99';if(kind==='origin')r.contributions[0]!.contributionLotId='bad';if(kind==='evidence')r.evidence.sha256='bad';if(kind==='owner')r.ownerId='bad';if(kind==='external')r.externalEvidenceId=null;if(kind==='extra')Object.assign(r,{automaticSettlement:true});
 expect(()=>parseOwnerCapitalReturnResult(f.wire,f.business,f.reference)).toThrow();
});
it('keeps noncash ownership settlement distinct from actual external money',()=>{
 const f=fixture(),input={...f.input,flow:'noncash_designation',externalIdentity:null};expect(parseOwnerCapitalReturnInput(input).externalIdentity).toBeNull();expect(()=>parseOwnerCapitalReturnInput({...input,externalIdentity:f.input.externalIdentity})).toThrow();
 f.wire.receipt.flow='noncash_designation';f.wire.receipt.externalEvidenceId=null;expect(parseOwnerCapitalReturnResult(f.wire,f.business,f.reference).state).toBe('committed');
});
it('seals both selections before I/O and rejects altered returned obligation portions',async()=>{
 const f=fixture();let calls=0;expect((await saveOwnerCapitalReturn(async(sql,args)=>{calls++;expect(sql).toContain('return_fictional_owner_capital(');expect(args).toHaveLength(20);f.input.contributionSlices[0]!.offsetCents='100';return f.wire;},f.args,f.business,f.reference.recoveryEpoch,f.input)).state).toBe('committed');expect(calls).toBe(1);
 await expect(saveOwnerCapitalReturn(async()=>f.wire,f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow();
});
