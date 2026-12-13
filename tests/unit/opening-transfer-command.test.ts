import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOpeningTransferSaveRequest,parseOpeningTransferOutcome} from '../../src/bookkeeping/opening-transfer-command-contract';
import {saveOpeningTransfer} from '../../src/bookkeeping/opening-transfer-command';
import {createPendingOpeningTransferStore,pendingOpeningTransfer,pendingOpeningTransferKey} from '../../src/client/pending-opening-transfer';
function fixture(){
 const businessId=randomUUID(),epoch=randomUUID(),operation={operationId:randomUUID(),recoveryEpoch:epoch,componentId:randomUUID(),settlementId:randomUUID()};
 const body={settlementId:operation.settlementId,componentId:operation.componentId,kind:'arrival',actualOn:'2026-06-01',targetChannelId:randomUUID(),targetVersion:'1',expectedRemainingCents:'700',grossCents:'300',netCents:'290',feeState:'confirmed',feeCents:'10',feeConfirmation:'Synthetic explicit withheld fee',inflowEvidence:{namespace:'statement',id:'CaseSensitive-IN',rawReference:'Synthetic settled credit',confirmation:'Synthetic confirmed arrival'},settlementEvidence:{reference:'Synthetic settlement document',sha256:'a'.repeat(64)},reason:'Synthetic opening transfer arrival'};
 const receipt={schemaVersion:1,businessId,openingCutoverId:randomUUID(),componentId:operation.componentId,settlementId:operation.settlementId,operationId:operation.operationId,kind:'arrival',actualOn:body.actualOn,grossCents:'300',netCents:'290',feeState:'confirmed',feeCents:'10',eventId:randomUUID(),remainingTransitCents:'400'};
 const args=[Buffer.alloc(32),randomUUID(),randomUUID(),'https://synthetic.example',randomUUID(),randomUUID(),new Date('2026-06-01T10:00:00Z'),businessId];return {businessId,epoch,operation,body,receipt,args};
}
it('refuses guessed fees, malformed dates, extra fields, wrong item bindings and fabricated zero bank evidence',()=>{
 const f=fixture();expect(parseOpeningTransferSaveRequest({operation:f.operation,body:f.body}).body.inflowEvidence!.id).toBe('CaseSensitive-IN');
 for(const patch of[{feeState:'unconfirmed'},{actualOn:'2026-02-30'},{debitCents:'300'},{componentId:randomUUID()},{grossCents:'9223372036854775808'},{netCents:'0',feeCents:'300'}])expect(()=>parseOpeningTransferSaveRequest({operation:f.operation,body:{...f.body,...patch}})).toThrow('OPENING_TRANSFER_COMMAND_REVIEW_REQUIRED');
 expect(parseOpeningTransferSaveRequest({operation:f.operation,body:{...f.body,netCents:'0',feeCents:'300',inflowEvidence:null}}).body.inflowEvidence).toBeNull();
});
it('seals the original request before awaiting the database and confirms the exact remaining principal',async()=>{
 const f=fixture();let finish!:(value:unknown)=>void,submitted:unknown[]=[];const query=vi.fn((_sql:string,values:unknown[])=>{submitted=values;return new Promise<unknown>(resolve=>{finish=resolve;});}),result=saveOpeningTransfer(query,f.args,f.businessId,f.epoch,{operation:f.operation,body:f.body});
 f.body.grossCents='700';f.body.inflowEvidence.id='Replacement';f.operation.settlementId=randomUUID();finish({state:'committed',receipt:f.receipt});
 expect((await result).state).toBe('committed');expect(query).toHaveBeenCalledTimes(1);expect(JSON.parse(submitted[10] as string)).toMatchObject({grossCents:'300',inflowEvidence:{id:'CaseSensitive-IN'}});
});
it('does not confirm a foreign receipt or another balance, and never retries an unknown outcome',async()=>{
 const f=fixture();for(const receipt of[{...f.receipt,businessId:randomUUID()},{...f.receipt,remainingTransitCents:'399'},{...f.receipt,settlementId:randomUUID()}])await expect(saveOpeningTransfer(async()=>({state:'committed',receipt}),f.args,f.businessId,f.epoch,{operation:f.operation,body:f.body})).rejects.toThrow('OPENING_TRANSFER_COMMAND_REVIEW_REQUIRED');
 const error=Error('Synthetic connection lost'),query=vi.fn(async()=>{throw error;});await expect(saveOpeningTransfer(query,f.args,f.businessId,f.epoch,{operation:f.operation,body:f.body})).rejects.toBe(error);expect(query).toHaveBeenCalledTimes(1);
});
it('binds original lookup and retirement to the retained operation and original epoch',()=>{
 const f=fixture(),decision={schemaVersion:1,state:'retired',businessId:f.businessId,operationId:f.operation.operationId,originalEpoch:f.epoch,reviewEpoch:randomUUID(),componentId:f.operation.componentId,settlementId:f.operation.settlementId,auditEventId:randomUUID()};
 expect(parseOpeningTransferOutcome({state:'retired',receipt:decision},f.businessId,f.operation,randomUUID(),'lookup').state).toBe('retired');
 expect(()=>parseOpeningTransferOutcome({state:'retired',receipt:{...decision,originalEpoch:randomUUID()}},f.businessId,f.operation,f.epoch,'lookup')).toThrow();expect(()=>parseOpeningTransferOutcome({state:'absent'},f.businessId,f.operation,randomUUID(),'lookup')).toThrow();expect(()=>parseOpeningTransferOutcome({state:'retired',receipt:decision},f.businessId,f.operation,f.epoch,'save')).toThrow();
});
it('keeps only opaque pending references and prevents replacement or clearing another save',()=>{
 const f=fixture(),values=new Map<string,string>(),storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}},store=createPendingOpeningTransferStore(storage),entry=pendingOpeningTransfer({schemaVersion:1,businessId:f.businessId,binding:'A'.repeat(43),operation:f.operation});
 values.set('crest.business-transfer.pending-reference.v1','Existing ordinary transfer');store.write(entry);expect(store.read()).toEqual(entry);expect(values.get(pendingOpeningTransferKey)).not.toContain('CaseSensitive-IN');expect(JSON.parse(values.get(pendingOpeningTransferKey)!)).toEqual(entry);expect(Object.keys(JSON.parse(values.get(pendingOpeningTransferKey)!)).sort()).toEqual(['binding','businessId','operation','schemaVersion']);expect(()=>store.write(entry)).toThrow();expect(()=>store.clear({...entry,operation:{...entry.operation,operationId:randomUUID()}})).toThrow();store.clear(entry);expect(store.read()).toBeNull();expect(values.get('crest.business-transfer.pending-reference.v1')).toBe('Existing ordinary transfer');
});
it('refuses damaged pending references without silently clearing the blocker',()=>{
 const values=new Map([[pendingOpeningTransferKey,'{"schemaVersion":1,"schemaVersion":1}']]),store=createPendingOpeningTransferStore({getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);},removeItem:key=>{values.delete(key);}});expect(()=>store.read()).toThrow('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');expect(values.has(pendingOpeningTransferKey)).toBe(true);
});
