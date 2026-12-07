import {expect,it} from 'vitest';
import {assessPeriodStatementCoverage,parsePeriodCloseReconciliationInventory} from '../../src/bookkeeping/period-close-reconciliation-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const first={statementId:id(1),startsOn:'2026-06-01',endsOn:'2026-06-15'},next={statementId:id(2),startsOn:'2026-06-16',endsOn:'2026-06-30'};
function fixture(){
 const binding={businessId:id(10),periodId:id(11),generation:'0',startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'UTC',state:'open' as const};
 const receipt={schemaVersion:1,businessId:id(10),accountId:id(12),statementId:id(13),reconciliationId:id(14),generation:'1',draftRevision:'1',operationId:id(15),approvedBy:id(16),approvedAt:'2026-07-01T00:00:00.000000Z',planSha256:'a'.repeat(64)};
 const wire={profile:'crest.period-close-reconciliation-inventory.v1',businessId:binding.businessId,periodId:binding.periodId,periodGeneration:'0',periodState:'open',startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:binding.timeZone,accounts:[{accountId:id(12),code:'1000',name:'Synthetic bank',requiredFrom:binding.startsOn,requiredThrough:binding.throughOn,scopeState:'required'}],statements:[{statementId:id(13),accountId:id(12),startsOn:binding.startsOn,endsOn:binding.throughOn,latestReconciliationId:id(14),latestGeneration:'1',verification:{state:'current',receipt,currentPlanSha256:'a'.repeat(64)}}],inventoryComplete:true,completeExceptionInventory:false,lockAuthorized:false,lockPerformed:false,sourceSha256:'b'.repeat(64)};
 return {binding,wire};
}
it('keeps parsed current proofs immutable and separate from mutable transport objects',()=>{
 const {binding,wire}=fixture(),parsed=parsePeriodCloseReconciliationInventory(wire,binding);expect(parsed.coverageComplete).toBe(true);expect(parsed.periodEndEvidenceComplete).toBe(true);
 const proof=parsed.statements[0]!.verification;expect(Object.isFrozen(proof)).toBe(true);if(!('receipt' in proof)||!proof.receipt)throw Error('RECEIPT_REQUIRED');expect(Object.isFrozen(proof.receipt)).toBe(true);wire.statements[0]!.verification.receipt.approvedBy=id(17);expect(proof.receipt.approvedBy).toBe(id(16));
});
it('refuses changed receipt identity, kind-independent scope and mismatched current plan hashes',()=>{
 for(const mutate of[(wire:ReturnType<typeof fixture>['wire'])=>{wire.statements[0]!.latestReconciliationId=id(18);},(wire:ReturnType<typeof fixture>['wire'])=>{wire.statements[0]!.verification.currentPlanSha256='c'.repeat(64);},(wire:ReturnType<typeof fixture>['wire'])=>{wire.accounts[0]!.requiredThrough='2026-07-01';}]){const {binding,wire}=fixture();mutate(wire);expect(()=>parsePeriodCloseReconciliationInventory(wire,binding)).toThrow();}
});
it('requires complete contiguous coverage rather than one approved statement somewhere in the month',()=>{
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[first])).toMatchObject({state:'coverage_gap',coveredThrough:'2026-06-15'});
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[next,first])).toMatchObject({state:'covered',closingStatementId:id(2)});
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[first,{...next,startsOn:'2026-06-17'}]).state).toBe('coverage_gap');
});
it('does not turn overlapping current approvals into a successful coverage union',()=>{
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[first,{...next,startsOn:'2026-06-15'}]).state).toBe('conflicting_approvals');
 expect(()=>assessPeriodStatementCoverage('2026-06-01','2026-06-30',[first,first])).toThrow();
});
it('distinguishes an approved interval crossing month end from exact month-end evidence',()=>{
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[{...first,endsOn:'2026-07-15'}])).toMatchObject({state:'covered',closingStatementId:null});
});
it('supports leap-day continuity and a partial opening month without inventing a missing interval',()=>{
 expect(assessPeriodStatementCoverage('2024-02-15','2024-03-01',[{...first,startsOn:'2024-02-15',endsOn:'2024-02-29'},{...next,startsOn:'2024-03-01',endsOn:'2024-03-01'}]).state).toBe('covered');
 expect(assessPeriodStatementCoverage('2026-06-01','2026-06-30',[]).state).toBe('coverage_gap');
});
