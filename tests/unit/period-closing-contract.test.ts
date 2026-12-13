import {expect,it} from 'vitest';
import {createHash,randomUUID} from 'node:crypto';
import {parsePeriodClosingBody,parsePeriodClosingReference,parsePeriodClosingReceipt,parsePeriodClosingResultWire} from '../../src/bookkeeping/period-closing-contract.ts';
function fixture(){
 const reference={operationId:randomUUID(),recoveryEpoch:randomUUID(),closingId:randomUUID()},businessId=randomUUID(),periodId=randomUUID(),empty=createHash('sha256').update('[]').digest('hex'),proof={reference:'Synthetic reviewed source inventory',sha256:'a'.repeat(64)},confirmation={schemaVersion:1,sourceSha256:'b'.repeat(64),sourceInventoryConfirmed:true,evidence:proof,reason:'Synthetic month-end approval'};
 const request={reference,periodId,expectedGeneration:'0',sourceSha256:'b'.repeat(64),planSha256:'c'.repeat(64),confirmation};
 const receipt={schemaVersion:1,profile:'crest.period-closing.v1',businessId,closingId:reference.closingId,periodId,scope:{startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'UTC',openingBoundary:false},previousGeneration:'0',lockedGeneration:'1',lockId:randomUUID(),kind:'clean',sourceSnapshotSha256:'b'.repeat(64),planSha256:'c'.repeat(64),reportSha256:'d'.repeat(64),exceptionCount:'0',exceptionRegisterSha256:empty,reconciliationCount:'0',reconciliationIdsSha256:empty,sourceCoverageEvidence:proof,reason:confirmation.reason,operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,actorId:randomUUID(),recordedAt:'2026-07-01T00:00:00.000000Z',ownerDeclaredSourceCompleteness:true,periodGenerationAdvanced:true,originalEvidenceRetained:true,postedHistoryChanged:false,lockPerformed:true,completeBooks:false};
 return{businessId,reference,request,receipt};
}
it('accepts only bounded close outcomes and binds recovered receipts to the original intent',()=>{
 const {businessId,reference,request,receipt}=fixture(),body=parsePeriodClosingBody(request);
 expect(parsePeriodClosingResultWire({state:'committed',receipt},businessId,reference,body).state).toBe('committed');
 for(const state of ['absent','review_required'])expect(parsePeriodClosingResultWire({state},businessId,reference)).toEqual({state});
 expect(parsePeriodClosingResultWire({state:'blocked',blockers:['control:owner_custody']},businessId,reference)).toEqual({state:'blocked',blockers:['control:owner_custody']});
 for(const wrong of [{state:'absent',receipt},{state:'blocked',blockers:[]},{state:'blocked',blockers:['private diagnostic']},{state:'blocked',blockers:['control:transit','control:transit']},{state:'conflict',reason:'unknown'},{state:'committed',receipt:{...receipt,sourceSnapshotSha256:'e'.repeat(64)}}])expect(()=>parsePeriodClosingResultWire(wrong,businessId,reference,body)).toThrow();
});
it('binds an absent-close retirement to its original identity and explicit current-epoch review',()=>{
 const {businessId,reference}=fixture(),receipt={schemaVersion:1,profile:'crest.period-closing-retirement.v1',businessId,operationId:reference.operationId,closingId:reference.closingId,originalEpoch:reference.recoveryEpoch,reviewEpoch:randomUUID(),reason:'Reviewed the absence of the original close',auditEventId:randomUUID()},result=parsePeriodClosingResultWire({state:'retired',receipt},businessId,reference);
 expect(result).toEqual({state:'retired',receipt});if(result.state!=='retired')throw Error('Expected retirement');expect(Object.isFrozen(result.receipt)).toBe(true);
 for(const wrong of [{...receipt,businessId:randomUUID()},{...receipt,originalEpoch:randomUUID()},{...receipt,closingId:randomUUID()},{...receipt,reason:''},{...receipt,reviewEpoch:'invalid'},{...receipt,lockPerformed:true}])expect(()=>parsePeriodClosingResultWire({state:'retired',receipt:wrong},businessId,reference)).toThrow();
});
it('binds the closing intent to an even generation, exact source and explicit owner declaration',()=>{
 const {request}=fixture(),read=parsePeriodClosingBody(request);request.confirmation.evidence.reference='Changed';expect(read.confirmation.evidence.reference).not.toBe('Changed');expect(Object.isFrozen(read.reference)).toBe(true);
 for(const wrong of [{...request,expectedGeneration:'1'},{...request,expectedGeneration:0},{...request,confirmation:{...request.confirmation,sourceInventoryConfirmed:false}},{...request,confirmation:{...request.confirmation,sourceSha256:'e'.repeat(64)}},{...request,lockAuthorized:true}])expect(()=>parsePeriodClosingBody(wrong)).toThrow('PERIOD_CLOSING_REVIEW_REQUIRED');
 expect(()=>parsePeriodClosingReference({...request.reference,closingId:request.reference.operationId})).toThrow();
});
it('preserves compact immutable close evidence without claiming complete books',()=>{
 const {businessId,reference,request,receipt}=fixture(),read=parsePeriodClosingReceipt(receipt,businessId,reference,parsePeriodClosingBody(request));expect(read.lockedGeneration).toBe('1');expect(read.completeBooks).toBe(false);receipt.scope.startsOn='2026-06-02';expect(read.scope.startsOn).toBe('2026-06-01');expect(Object.isFrozen(read.sourceCoverageEvidence)).toBe(true);
});
it('allows a qualified close only with retained exceptions and keeps it visibly incomplete',()=>{
 const {businessId,reference,receipt}=fixture();expect(parsePeriodClosingReceipt({...receipt,kind:'qualified',exceptionCount:'1',exceptionRegisterSha256:'f'.repeat(64)},businessId,reference)).toMatchObject({kind:'qualified',completeBooks:false});
 for(const wrong of [{...receipt,kind:'qualified'},{...receipt,exceptionCount:'1'},{...receipt,exceptionRegisterSha256:'f'.repeat(64)},{...receipt,reconciliationIdsSha256:'f'.repeat(64)},{...receipt,exceptionCount:'10001'}])expect(()=>parsePeriodClosingReceipt(wrong,businessId,reference)).toThrow();
});
it('refuses foreign, stale, rewritten or unsupported receipts',()=>{
 const {businessId,reference,request,receipt}=fixture();for(const wrong of [{...receipt,businessId:randomUUID()},{...receipt,operationId:randomUUID()},{...receipt,previousGeneration:'1',lockedGeneration:'2'},{...receipt,lockedGeneration:'3'},{...receipt,sourceSnapshotSha256:'e'.repeat(64)},{...receipt,postedHistoryChanged:true},{...receipt,lockPerformed:false},{...receipt,completeBooks:true},{...receipt,originalEvidenceRetained:false},{...receipt,extra:true}])expect(()=>parsePeriodClosingReceipt(wrong,businessId,reference,parsePeriodClosingBody(request))).toThrow();
});
it('enforces an elapsed local calendar month and explicit partial cutover boundary',()=>{
 const {businessId,reference,receipt}=fixture();expect(parsePeriodClosingReceipt({...receipt,scope:{...receipt.scope,startsOn:'2026-06-12',openingBoundary:true}},businessId,reference).scope.openingBoundary).toBe(true);
 for(const wrong of [{...receipt,recordedAt:'2026-06-30T23:59:59.999999Z'},{...receipt,scope:{...receipt.scope,startsOn:'2026-06-12'}},{...receipt,scope:{...receipt.scope,throughOn:'2026-06-29'}},{...receipt,scope:{...receipt.scope,timeZone:'invalid'}}])expect(()=>parsePeriodClosingReceipt(wrong,businessId,reference)).toThrow();
});
