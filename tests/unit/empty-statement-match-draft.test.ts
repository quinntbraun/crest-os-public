import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {parseStatementMatchDraftInput,parseStatementMatchDraftReceipt,parseStatementMatchDraftRead,parseStatementMatchDraftSave} from '../../src/bookkeeping/statement-match-draft-contract';
const businessId=randomUUID(),statementId=randomUUID();
const input={statementId,recoveryEpoch:randomUUID(),operationId:randomUUID(),expectedRevision:'0',reason:'Reviewed unchanged synthetic account',allocations:[],movementFromOn:'2026-06-01'};
const receipt={schemaVersion:2,businessId,statementId,revision:'1',operationId:input.operationId,recordedBy:randomUUID(),recordedAt:'2026-06-06T12:00:00.000000Z',state:'draft',reason:input.reason,allocations:[],movementFromOn:input.movementFromOn};
it('requires the explicit new capability for an empty first draft and version2 receipt',()=>{
 expect(()=>parseStatementMatchDraftInput(input)).toThrow();expect(parseStatementMatchDraftInput(input,true)).toEqual(input);
 expect(()=>parseStatementMatchDraftReceipt(receipt,businessId,statementId)).toThrow();
 expect(parseStatementMatchDraftRead({draft:receipt},businessId,statementId,null,true)).toEqual(receipt);
 expect(parseStatementMatchDraftSave({state:'committed',receipt},businessId,input,true)).toEqual({state:'committed',receipt});
});
it('preserves legacy first-empty refusal even when version2 parsing is available',()=>{
 expect(()=>parseStatementMatchDraftReceipt({...receipt,schemaVersion:1},businessId,statementId,true)).toThrow();
 expect(()=>parseStatementMatchDraftReceipt({...receipt,schemaVersion:3},businessId,statementId,true)).toThrow();
 const legacy={...receipt,schemaVersion:1,revision:'2'};expect(parseStatementMatchDraftReceipt(legacy,businessId,statementId)).toEqual(legacy);
});
it('retains exact identity, review reason, revision and original command checks for empty drafts',()=>{
 for(const edit of [{statementId:randomUUID()},{operationId:randomUUID()},{revision:'2'},{reason:'Different review'},{movementFromOn:'2026-06-02'}])expect(()=>parseStatementMatchDraftSave({state:'committed',receipt:{...receipt,...edit}},businessId,input,true)).toThrow();
 expect(()=>parseStatementMatchDraftInput({...input,reason:''},true)).toThrow();
 expect(()=>parseStatementMatchDraftReceipt({...receipt,extra:true},businessId,statementId,true)).toThrow();
});
