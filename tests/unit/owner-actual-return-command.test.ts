import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {saveOwnerActualReturn,recoverOwnerActualReturn} from '../../src/bookkeeping/owner-actual-return-command';
import {parseOwnerActualReturnResult} from '../../src/bookkeeping/owner-actual-return-contract';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const business=id(1),reference={operationId:id(2),recoveryEpoch:id(3),receiptId:id(4),contributionLotId:id(5),custodyLotId:id(6)},input={reference,originalSettlementId:id(7),actualOn:'2026-07-01',expectedFinanceSequence:'19',channelId:id(8),channelVersion:'2',custodySlices:[{originalMovementId:id(9),offsetCents:'1',cents:'4'}],contributionSlices:[{originalMovementId:id(10),offsetCents:'50',cents:'4'}],fundingElection:'contribution',externalIdentity:{namespace:'SyntheticBank',id:'Incoming1',rawReference:'Synthetic actual transfer'},receivedCents:'4',evidence:{reference:'Synthetic retained receipt',sha256:'a'.repeat(64)},reason:'Explicit new contribution of actual received money',confirmedReceived:true,confirmedContribution:true};
 const wire={state:'committed',receipt:{schemaVersion:1,businessId:business,operationId:reference.operationId,receiptId:reference.receiptId,originalSettlementId:input.originalSettlementId,eventId:id(11),actualOn:input.actualOn,cents:'4',fundingElection:'contribution',channelVersionId:id(12),contributionLotId:reference.contributionLotId,custodyLotId:reference.custodyLotId,externalEvidenceId:id(13),custodySlices:structuredClone(input.custodySlices),contributionSlices:structuredClone(input.contributionSlices),expectedFinanceSequence:input.expectedFinanceSequence,evidence:structuredClone(input.evidence),reason:input.reason,confirmedReceived:true,confirmedContribution:true}};
 return {business,reference,input,wire,args:['hash',id(14),id(15),'issuer',id(16),id(17),'deadline',business]};
}
it('seals the full receipt intent before I/O and preserves exact saved response bindings',async()=>{
 const f=fixture();let calls=0;
 const result=await saveOwnerActualReturn(async(sql,args)=>{calls++;expect(sql).toContain('record_fictional_owner_actual_capital_return(');expect(args).toHaveLength(10);const sent=JSON.parse(args[9] as string);expect(sent).toEqual(f.input);f.input.reference.receiptId=id(20);f.input.custodySlices[0]!.cents='3';f.input.evidence.reference='Changed';return f.wire;},f.args,f.business,f.reference.recoveryEpoch,f.input);
 expect(calls).toBe(1);expect(result.state).toBe('committed');if(result.state==='committed'){expect(result.receipt.receiptId).toBe(id(4));expect(Object.isFrozen(result.receipt.custodySlices[0])).toBe(true);}
});
it.each([{businessId:id(20)},{receiptId:id(20)},{contributionLotId:id(20)},{custodyLotId:id(20)},{operationId:id(20)},{cents:'3'},{confirmedReceived:false},{confirmedContribution:false},{fundingElection:'due_owner'},{externalEvidenceId:null},{extra:true}])('rejects malformed or substituted receipt identity %j',change=>{
 const f=fixture();expect(()=>parseOwnerActualReturnResult({...f.wire,receipt:{...f.wire.receipt,...change}},f.business,f.reference)).toThrow();
});
it.each([{originalSettlementId:id(20)},{actualOn:'2026-07-02'},{expectedFinanceSequence:'20'},{reason:'Changed reason'},{evidence:{reference:'Changed evidence',sha256:'a'.repeat(64)}},{custodySlices:[{originalMovementId:id(9),offsetCents:'2',cents:'4'}]},{contributionSlices:[{originalMovementId:id(10),offsetCents:'51',cents:'4'}]}])('refuses a structurally valid receipt that differs from the submitted intent %j',async change=>{
 const f=fixture();await expect(saveOwnerActualReturn(async()=>({...f.wire,receipt:{...f.wire.receipt,...change}}),f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow();
});
it('never retries an unknown write and refuses stale epochs or business before I/O',async()=>{
 const f=fixture(),query=vi.fn(async()=>{throw Error('Unknown commit');});await expect(saveOwnerActualReturn(query,f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow('Unknown commit');expect(query).toHaveBeenCalledTimes(1);query.mockClear();
 await expect(saveOwnerActualReturn(query,f.args,f.business,id(20),f.input)).rejects.toThrow();await expect(saveOwnerActualReturn(query,f.args,id(20),f.reference.recoveryEpoch,f.input)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it('keeps review-required outcomes unresolved and distinguishes write conflicts',async()=>{
 const f=fixture(),query=vi.fn(async()=>({state:'review_required'}));expect(await recoverOwnerActualReturn(query,f.args,f.business,id(20),f.reference)).toEqual({state:'review_required'});expect(query).toHaveBeenCalledTimes(1);
 await expect(saveOwnerActualReturn(query,f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow();expect(await saveOwnerActualReturn(async()=>({state:'conflict',reason:'operation'}),f.args,f.business,f.reference.recoveryEpoch,f.input)).toEqual({state:'conflict',reason:'operation'});
});
it('binds lookup and retirement to the original epoch and retains the original audited retirement',async()=>{
 const f=fixture(),review=id(20),retired={state:'retired',receipt:{schemaVersion:1,businessId:f.business,operationId:f.reference.operationId,receiptId:f.reference.receiptId,originalEpoch:f.reference.recoveryEpoch,reviewEpoch:review,reason:'Previously reviewed absent receipt',auditEventId:id(21)}};
 const result=await recoverOwnerActualReturn(async(sql,args)=>{expect(sql).toContain('retire_fictional_owner_actual_capital_return(');expect(args.slice(8)).toEqual([id(22),f.reference.recoveryEpoch,f.reference.operationId,f.reference.receiptId,'Close original request']);return retired;},f.args,f.business,id(22),f.reference,'Close original request');expect(result).toEqual(retired);
 await expect(recoverOwnerActualReturn(async()=>({state:'absent'}),f.args,f.business,review,f.reference,'Close original request')).rejects.toThrow();
 for(const change of [{originalEpoch:id(22)},{auditEventId:null},{receiptId:id(22)},{extra:true}])expect(()=>parseOwnerActualReturnResult({...retired,receipt:{...retired.receipt,...change}},f.business,f.reference)).toThrow();
});
