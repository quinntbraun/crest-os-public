import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {reconciliationWorkspaceFixture} from '../fixtures/reconciliation';
import {parseReconciliationPendingOperation,parseReconciliationRecovery} from '../../src/bookkeeping/reconciliation-recovery-contract';
import {pendingReconciliation,createPendingReconciliationStore,pendingReconciliationKey} from '../../src/client/pending-reconciliation';
import {reconciliationEditor,reconciliationEditorReview,reconciliationDollars} from '../../src/client/reconciliation-editor';
import {parseReconciliationWorkspace} from '../../src/bookkeeping/reconciliation-workspace-contract';
const f=reconciliationWorkspaceFixture(),binding='a'.repeat(42)+'A',operation=parseReconciliationPendingOperation({kind:'approval',reference:f.reference});
const pending=pendingReconciliation({schemaVersion:1,businessId:f.businessId,binding,operation});
function memory(){const values=new Map<string,string>();return {values,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
it('retains only opaque identities, prevents overwrite and requires the same reference before clearing',()=>{
 const storage=memory(),store=createPendingReconciliationStore(storage);store.write(pending);expect(store.read()).toEqual(pending);expect(JSON.parse(storage.values.get(pendingReconciliationKey)!)).toEqual(pending);expect(()=>store.write(pending)).toThrow();
 const changed=pendingReconciliation({...pending,operation:{...operation,reference:{...operation.reference,operationId:randomUUID()}}});expect(()=>store.clear(changed)).toThrow();store.clear(pending);expect(store.read()).toBeNull();
});
it('rejects opaque-reference accessors, hidden financial data, duplicate JSON keys and changed in-flight storage',()=>{
 const storage=memory(),store=createPendingReconciliationStore(storage);expect(()=>pendingReconciliation({...pending,amount:'100'})).toThrow();
 const getter=Object.defineProperty({...pending},'binding',{get:()=>binding,enumerable:true});expect(()=>pendingReconciliation(getter)).toThrow();
 storage.values.set(pendingReconciliationKey,JSON.stringify(pending).replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'));expect(()=>store.read()).toThrow();
 storage.values.clear();store.write(pending);storage.values.set(pendingReconciliationKey,JSON.stringify({...pending,binding:'b'.repeat(42)+'A'}));expect(()=>store.require(pending)).toThrow();
});
it('distinguishes original approval, draft, absence and exact audited retirement',()=>{
 expect(parseReconciliationRecovery({state:'committed',receipt:f.receipt},f.businessId,operation).state).toBe('committed');
 const retired={schemaVersion:1,state:'retired',businessId:f.businessId,operation,reviewEpoch:f.epoch,auditEventId:randomUUID()};expect(parseReconciliationRecovery({state:'retired',receipt:retired},f.businessId,operation,true).state).toBe('retired');
 expect(()=>parseReconciliationRecovery({state:'retired',receipt:{...retired,operation:{...operation,reference:{...f.reference,statementId:randomUUID()}}}},f.businessId,operation)).toThrow();expect(()=>parseReconciliationRecovery({state:'absent'},f.businessId,operation,true)).toThrow();
 const draftOperation=parseReconciliationPendingOperation({kind:'draft',reference:{operationId:randomUUID(),statementId:f.statementId,recoveryEpoch:f.epoch,expectedRevision:'0'}}),draft={schemaVersion:2,businessId:f.businessId,statementId:f.statementId,revision:'1',operationId:draftOperation.reference.operationId,recordedBy:f.actorId,recordedAt:f.receipt.approvedAt,state:'draft',reason:'Original empty review',allocations:[],movementFromOn:'2026-06-01'};
 expect(parseReconciliationRecovery({state:'committed',receipt:draft},f.businessId,draftOperation).state).toBe('committed');expect(()=>parseReconciliationRecovery({state:'committed',receipt:{...draft,revision:'2'}},f.businessId,draftOperation)).toThrow();
});
function editorFixture(sign=1){
 const rowId=randomUUID(),movementId=randomUUID(),cents=String(sign*100),raw={...f.workspace,statement:{...f.workspace.statement,closingCents:String(10000+sign*100),rowCount:1},rows:[{id:rowId,statementOn:'2026-06-03',signedCents:cents,matchedCents:'0',remainingCents:cents}],sources:[{kind:'movement',movementId,eventId:randomUUID(),template:'P03',effectiveOn:'2026-06-02',cents,matchedCents:'0',remainingCents:cents,reference:'TX-1',label:'Book transaction'}]};
 const workspace=parseReconciliationWorkspace(raw,f.businessId,f.statementId);if(workspace.state!=='loaded')throw Error();return {workspace,rowId,movementId};
}
it('calculates positive and negative partial matches exactly and rejects overcapacity or wrong direction',()=>{
 for(const sign of [1,-1]){const e=editorFixture(sign),match={statementRowId:e.rowId,movementId:e.movementId,signedCents:String(sign*60)},model=reconciliationEditor(e.workspace,[match],[]);expect(model.issues).toEqual([]);expect(model.rows[0]?.remaining).toBe(BigInt(sign*40));expect(model.sources[0]?.remaining).toBe(BigInt(sign*40));expect(reconciliationEditor(e.workspace,[{...match,signedCents:String(sign*101)}],[]).issues.length).toBeGreaterThan(0);expect(reconciliationEditor(e.workspace,[{...match,signedCents:String(-sign*60)}],[]).issues.length).toBeGreaterThan(0);}
});
it('requires a saved ordinary draft before preparing the server review and keeps exact signed decimal input',()=>{
 const e=editorFixture();expect(()=>reconciliationEditorReview(e.workspace,[],[],[])).toThrow();expect(reconciliationDollars('-0.01')).toBe('-1');expect(reconciliationDollars('90071992547409.93')).toBe('9007199254740993');for(const value of ['0','-0.00','0.001','92233720368547758.08'])expect(()=>reconciliationDollars(value)).toThrow();
});
