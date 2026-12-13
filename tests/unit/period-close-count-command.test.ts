import {expect,it} from 'vitest';
import {parsePeriodCloseCountOutcome,parsePeriodCloseCountReceipt,parsePeriodCloseCountSaveRequest} from '../../src/bookkeeping/period-close-count-command-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const business=id(1),operation={operationId:id(2),recoveryEpoch:id(3),periodId:id(4),accountId:id(5)};
const receipt={schemaVersion:1,businessId:business,countId:id(6),...operation,revision:'1',periodGeneration:'0',sourceSha256:'a'.repeat(64),asOfOn:'2026-06-30',bookCents:'9007199254740993',countedCents:'9007199254740992',differenceCents:'-1',reviewState:'needs_review',auditEventId:id(7),lockPerformed:false,completeBooks:false};
it('binds exact count receipts to the original operation and epoch',()=>{
 const result=parsePeriodCloseCountOutcome({state:'committed',receipt},business,operation,operation.recoveryEpoch,'lookup');expect(result.state).toBe('committed');expect(Object.isFrozen(result)).toBe(true);
 for(const patch of[{operationId:id(8)},{recoveryEpoch:id(8)},{accountId:id(8)},{differenceCents:'0'},{reviewState:'review_ready'},{lockPerformed:true}])expect(()=>parsePeriodCloseCountOutcome({state:'committed',receipt:{...receipt,...patch}},business,operation,operation.recoveryEpoch,'lookup')).toThrow();
});
it('keeps absent old-epoch references unresolved and disallows absence as a save result',()=>{
 expect(parsePeriodCloseCountOutcome({state:'review_required'},business,operation,id(8),'lookup').state).toBe('review_required');expect(()=>parsePeriodCloseCountOutcome({state:'absent'},business,operation,id(8),'lookup')).toThrow();expect(()=>parsePeriodCloseCountOutcome({state:'absent'},business,operation,operation.recoveryEpoch,'save')).toThrow();
});
it('validates scoped retirement receipts independently of the currently reviewed epoch',()=>{
 const retired={schemaVersion:1,state:'retired',businessId:business,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:id(9),periodId:operation.periodId,accountId:operation.accountId,auditEventId:id(7)};
 expect(parsePeriodCloseCountOutcome({state:'retired',receipt:retired},business,operation,id(10),'lookup').state).toBe('retired');expect(()=>parsePeriodCloseCountOutcome({state:'retired',receipt:{...retired,originalEpoch:id(8)}},business,operation,id(10),'lookup')).toThrow();
});
it('rejects extra request fields and mismatched account references before a write',()=>{
 const count={schemaVersion:1,businessId:business,periodId:operation.periodId,periodGeneration:'0',accountId:operation.accountId,sourceSha256:'a'.repeat(64),asOfOn:'2026-06-30',observedAt:'2026-06-30T12:00:00.000000Z',reason:'Synthetic count',evidence:{},detail:{}};
 expect(parsePeriodCloseCountSaveRequest({operation,expectedRevision:'0',count}).operation).toEqual(operation);expect(()=>parsePeriodCloseCountSaveRequest({operation,expectedRevision:'0',count:{...count,accountId:id(8)}})).toThrow();expect(()=>parsePeriodCloseCountSaveRequest({operation,expectedRevision:'0',count,verified:true})).toThrow();expect(()=>parsePeriodCloseCountReceipt({...receipt,completeBooks:true},business,operation)).toThrow();
});
