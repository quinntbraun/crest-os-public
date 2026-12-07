import {randomUUID as id} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {unclassifiedResolutionCommands,parseUnclassifiedResolutionReference,parseUnclassifiedResolutionReferenceOutcome} from '../../src/bookkeeping/unclassified-resolution-reference';
import {recoverUnclassifiedResolutionReference,retireUnclassifiedResolutionReference} from '../../src/bookkeeping/unclassified-resolution-reference-command';
import {createPendingUnclassifiedResolutionStore,pendingUnclassifiedResolutionKey} from '../../src/client/pending-unclassified-resolution';
import {dispatchUnclassifiedOutflow} from '../../src/bookkeeping/unclassified-outflow-workspace';
import {unclassifiedResolutionReferencesAvailable} from '../../src/bookkeeping/unclassified-resolution-reference-capability';
import {readFileSync} from 'node:fs';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity';
import {currentAccounting175Identity} from '../../src/tooling/current-accounting175-identity';
import {resolutionReference176Identity} from '../../src/tooling/resolution-reference176-identity';

function fixture(){
 const business=id(),epoch=id(),original={schemaVersion:1 as const,businessId:business,commandType:unclassifiedResolutionCommands.distribution,reference:{operationId:id(),recoveryEpoch:epoch,itemId:id(),resolutionId:id()}},args=[Buffer.alloc(32),id(),id(),'https://synthetic.invalid',id(),id(),'2026-12-07T12:00:00Z',business];
 const body={schemaVersion:1,businessId:business,reference:{operationId:original.reference.operationId,recoveryEpoch:epoch,resolutionId:original.reference.resolutionId},itemId:original.reference.itemId,action:'classify',cents:'20',effectiveOn:'2026-01-01',expectedGeneration:'0',ownerMappingId:id(),historySha256:'a'.repeat(64),expectedRevision:'0',reversesId:null,originalSourceSha256:null,evidence:{reference:'Synthetic reviewed owner distribution',sha256:'b'.repeat(64)},reason:'Synthetic explicit economic classification'};
 const outcome={state:'committed',receipt:{schemaVersion:1,businessId:business,resolutionId:original.reference.resolutionId,itemId:original.reference.itemId,operationId:original.reference.operationId,eventId:id(),body,sourceSha256:'c'.repeat(64),revision:'1',historySha256:'d'.repeat(64),unresolvedCents:'11',moneyMovementRecorded:false}};
 const reason='Synthetic owner closes the confirmed absent attempt',retired={schemaVersion:1,state:'retired',original,retirement:{operationRowId:id(),auditEventId:id(),recoveryEpoch:epoch,reason,recordedAt:'2026-12-07T05:00:00.123456Z'}};
 return {business,epoch,original,args,body,outcome,reason,retired};
}
it.each(Object.values(unclassifiedResolutionCommands))('retains only opaque identities for %s',commandType=>{
 const f=fixture(),input={...f.original,commandType},sealed=parseUnclassifiedResolutionReference(input,f.business);
 expect(sealed).toEqual(input);expect(Object.isFrozen(sealed.reference)).toBe(true);expect(Object.keys(sealed.reference)).toEqual(['operationId','recoveryEpoch','itemId','resolutionId']);
 expect(()=>parseUnclassifiedResolutionReference({...input,amountCents:'1'},f.business)).toThrow();expect(()=>parseUnclassifiedResolutionReference({...input,reference:{...input.reference,reason:'private'}},f.business)).toThrow();
 expect(()=>parseUnclassifiedResolutionReference(input,id())).toThrow();
});
it('rejects getter metadata without invoking it and rejects unknown financial families',()=>{
 const f=fixture(),getter=vi.fn(()=>f.original.reference),input={...f.original};Object.defineProperty(input,'reference',{enumerable:true,get:getter});expect(()=>parseUnclassifiedResolutionReference(input,f.business)).toThrow();expect(getter).not.toHaveBeenCalled();
 expect(()=>parseUnclassifiedResolutionReference({...f.original,commandType:'finance.unclassified_outflow.unknown'},f.business)).toThrow();
});
it('requires the complete typed receipt and every original identity before recognizing a saved classification',()=>{
 const f=fixture();expect(parseUnclassifiedResolutionReferenceOutcome(f.outcome,f.original,f.epoch)).toEqual(f.outcome);
 for(const field of ['operationId','recoveryEpoch','itemId','resolutionId'] as const)expect(()=>parseUnclassifiedResolutionReferenceOutcome(f.outcome,{...f.original,reference:{...f.original.reference,[field]:id()}},f.epoch)).toThrow();
 expect(()=>parseUnclassifiedResolutionReferenceOutcome({...f.outcome,receipt:{...f.outcome.receipt,moneyMovementRecorded:true}},f.original,f.epoch)).toThrow();
});
it('distinguishes absent old epochs and accepts only the exact audited retirement',()=>{
 const f=fixture();expect(parseUnclassifiedResolutionReferenceOutcome({state:'absent'},f.original,f.epoch)).toEqual({state:'absent'});
 expect(parseUnclassifiedResolutionReferenceOutcome({state:'review_required'},f.original,id())).toEqual({state:'review_required'});expect(()=>parseUnclassifiedResolutionReferenceOutcome({state:'absent'},f.original,id())).toThrow();
 expect(parseUnclassifiedResolutionReferenceOutcome(f.retired,f.original,f.epoch)).toEqual(f.retired);
 expect(()=>parseUnclassifiedResolutionReferenceOutcome({...f.retired,original:{...f.original,reference:{...f.original.reference,itemId:id()}}},f.original,f.epoch)).toThrow();
});
it('never retries a lost lookup or retirement and binds retirement to the current epoch and reason',async()=>{
 const f=fixture(),query=vi.fn(async()=>{throw Error('SYNTHETIC_REPLY_LOST');});
 await expect(recoverUnclassifiedResolutionReference(query,f.args,f.business,f.epoch,f.original)).rejects.toThrow('SYNTHETIC_REPLY_LOST');expect(query).toHaveBeenCalledTimes(1);
 query.mockClear();await expect(retireUnclassifiedResolutionReference(query,f.args,f.business,f.epoch,f.original,f.reason)).rejects.toThrow('SYNTHETIC_REPLY_LOST');expect(query).toHaveBeenCalledTimes(1);
 expect(await retireUnclassifiedResolutionReference(async()=>f.retired,f.args,f.business,f.epoch,f.original,f.reason)).toEqual(f.retired);
 await expect(retireUnclassifiedResolutionReference(async()=>({...f.retired,retirement:{...f.retired.retirement,reason:'Other reason'}}),f.args,f.business,f.epoch,f.original,f.reason)).rejects.toThrow();
});
it('round trips an opaque pending reference and refuses duplicates or substituted entries without clearing it',()=>{
 const f=fixture(),memory=new Map<string,string>(),storage={getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>{memory.set(key,value);},removeItem:(key:string)=>{memory.delete(key);}},store=createPendingUnclassifiedResolutionStore(storage),entry={schemaVersion:1 as const,businessId:f.business,binding:'A'.repeat(43),original:f.original};
 store.write(entry);expect(store.read()).toEqual(entry);const bytes=memory.get(pendingUnclassifiedResolutionKey)!;expect(bytes).not.toContain('cents');expect(bytes).not.toContain('evidence');expect(bytes).not.toContain('reason');
 expect(()=>store.write(entry)).toThrow();expect(()=>store.clear({...entry,binding:'B'.repeat(43)})).toThrow();expect(memory.get(pendingUnclassifiedResolutionKey)).toBe(bytes);
 memory.set(pendingUnclassifiedResolutionKey,bytes.replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'));expect(()=>store.read()).toThrow();memory.set(pendingUnclassifiedResolutionKey,bytes);store.clear(entry);expect(store.read()).toBe(null);
});
it('refuses invalid retirement metadata before marking a possible financial submission',async()=>{
 const f=fixture(),mark=vi.fn(),query=vi.fn(async()=>f.retired);
 await expect(dispatchUnclassifiedOutflow('unclassified-resolution-reference-retire',query,f.args,f.business,f.epoch,{reviewEpoch:f.epoch,original:{...f.original,businessId:id()},reason:f.reason},mark)).rejects.toThrow();expect(mark).not.toHaveBeenCalled();expect(query).not.toHaveBeenCalled();
 expect(await dispatchUnclassifiedOutflow('unclassified-resolution-reference-retire',query,f.args,f.business,f.epoch,{reviewEpoch:f.epoch,original:f.original,reason:f.reason},mark)).toEqual(f.retired);expect(mark).toHaveBeenCalledTimes(1);expect(query).toHaveBeenCalledTimes(1);
});
it('requires the exact176 history and all three restricted functions, refusing earlier and unknown databases',async()=>{
 const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
 const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity,resolutionReference176Identity];
 const query=vi.fn(async(sql:string)=>sql.startsWith('SELECT current_user=')?true:history);expect(await unclassifiedResolutionReferencesAvailable(query)).toBe(true);expect(query.mock.calls[0]![0]).toContain('count(*)=3');expect(query.mock.calls[0]![0]).toContain("NOT has_function_privilege('crest_web'");
 for(const rows of [history.slice(0,-1),[...history,{version:'20270601185600',name:'unknown'}],[...history.slice(0,-1),{...resolutionReference176Identity,name:'altered'}]])expect(await unclassifiedResolutionReferencesAvailable(async sql=>sql.startsWith('SELECT current_user=')?true:rows)).toBe(false);
 const denied=vi.fn(async()=>false);expect(await unclassifiedResolutionReferencesAvailable(denied)).toBe(false);expect(denied).toHaveBeenCalledTimes(1);
});
