import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerCapitalReturnReversalInput,parseOwnerCapitalReturnReversalResult} from '../../src/bookkeeping/owner-capital-return-reversal-contract';
import {saveOwnerCapitalReturnReversal,recoverOwnerCapitalReturnReversal} from '../../src/bookkeeping/owner-capital-return-reversal-command';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const business=id(1),reference={operationId:id(2),recoveryEpoch:id(3),reversalId:id(4)},custodySlices=[{originalMovementId:id(5),offsetCents:'10',cents:'100'}],contributionSlices=[{originalMovementId:id(6),offsetCents:'20',cents:'100'}],input={reference,originalSettlementId:id(7),actualOn:'2026-06-25',kind:'erroneous_no_movement',custodySlices,contributionSlices,evidence:{reference:'Verified no actual money moved',sha256:'a'.repeat(64)},reason:'Correct the erroneous original return',confirmed:true};
 const wire={state:'committed',receipt:{schemaVersion:1,kind:input.kind,businessId:business,operationId:reference.operationId,reversalId:reference.reversalId,originalSettlementId:input.originalSettlementId,eventId:id(8),actualOn:input.actualOn,cents:'100',custodySlices:structuredClone(custodySlices),contributionSlices:structuredClone(contributionSlices),originalExternalEvidenceId:id(9),evidenceDisposition:'erroneous_no_movement',evidence:structuredClone(input.evidence),reason:input.reason,confirmed:true}};
 return {business,reference,input,wire,args:['hash',id(10),id(11),'issuer',id(12),id(13),'deadline',business]};
}
it('requires exact paired ranges and evidenced explicit no-movement intent',()=>{
 const f=fixture();expect(Object.isFrozen(parseOwnerCapitalReturnReversalInput(f.input).custodySlices[0])).toBe(true);
 for(const value of [{...f.input,confirmed:false},{...f.input,kind:'actual_return'},{...f.input,contributionSlices:[{...f.input.contributionSlices[0],cents:'99'}]},{...f.input,custodySlices:[...f.input.custodySlices,...f.input.custodySlices]},{...f.input,custodySlices:[{...f.input.custodySlices[0],offsetCents:'9223372036854775800'}]}])expect(()=>parseOwnerCapitalReturnReversalInput(value)).toThrow();
 const r=parseOwnerCapitalReturnReversalResult(f.wire,f.business,f.reference);expect(Object.isFrozen(r)).toBe(true);
 for(const change of [{cents:'99'},{operationId:id(14)},{originalExternalEvidenceId:'invalid'},{evidenceDisposition:'actual_money_returned'},{automaticRetry:true}])expect(()=>parseOwnerCapitalReturnReversalResult({...f.wire,receipt:{...f.wire.receipt,...change}},f.business,f.reference)).toThrow();
});
it('seals selections before I/O and refuses a receipt changed from the sent original',async()=>{
 const f=fixture();let calls=0;
 const result=await saveOwnerCapitalReturnReversal(async(sql,args)=>{calls++;expect(sql).toContain('reverse_fictional_owner_capital_return(');expect(args).toHaveLength(19);expect(JSON.parse(args[14] as string)).toEqual(f.input.custodySlices);f.input.custodySlices[0]!.cents='99';return f.wire;},f.args,f.business,f.reference.recoveryEpoch,f.input);expect(result.state).toBe('committed');expect(calls).toBe(1);
 const other=fixture();await expect(saveOwnerCapitalReturnReversal(async()=>({...other.wire,receipt:{...other.wire.receipt,originalSettlementId:id(15)}}),other.args,other.business,other.reference.recoveryEpoch,other.input)).rejects.toThrow();
});
it('never retries an uncertain write and refuses stale recovery epochs before I/O',async()=>{
 const f=fixture(),transport=vi.fn(async()=>{throw Error('Unacknowledged transaction');});await expect(saveOwnerCapitalReturnReversal(transport,f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow('Unacknowledged transaction');expect(transport).toHaveBeenCalledTimes(1);
 transport.mockClear();await expect(saveOwnerCapitalReturnReversal(transport,f.args,f.business,id(16),f.input)).rejects.toThrow();expect(transport).not.toHaveBeenCalled();
});
it('keeps original and recorded epochs distinct and rejects malformed retirement acknowledgments',async()=>{
 const f=fixture(),review=id(17),retired={state:'retired',receipt:{schemaVersion:1,businessId:f.business,operationId:f.reference.operationId,reversalId:f.reference.reversalId,originalEpoch:f.reference.recoveryEpoch,reviewEpoch:review,reason:'Reviewed absent original'}};
 const result=await recoverOwnerCapitalReturnReversal(async(sql,args)=>{expect(sql).toContain('retire_fictional_owner_capital_return_reversal(');expect(args.slice(8,12)).toEqual([review,f.reference.operationId,f.reference.recoveryEpoch,f.reference.reversalId]);return retired;},f.args,f.business,review,f.reference,'Reviewed absent original');expect(result.state).toBe('retired');
 await expect(recoverOwnerCapitalReturnReversal(async()=>({state:'absent'}),f.args,f.business,review,f.reference,'Reviewed absent original')).rejects.toThrow();
 await expect(recoverOwnerCapitalReturnReversal(async()=>({...retired,receipt:{...retired.receipt,reviewEpoch:'invalid'}}),f.args,f.business,review,f.reference,'Reviewed absent original')).rejects.toThrow();
});
