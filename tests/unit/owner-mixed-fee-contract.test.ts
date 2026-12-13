import {expect,it} from 'vitest';
import {parseOwnerMixedFeeSave,parseOwnerMixedFeeReceipt,parseOwnerMixedFeeOutcome,ownerMixedFeeReceiptMatchesSave} from '../../src/bookkeeping/owner-mixed-fee-contract';
import {parseOwnerCustodyFeeReceipt} from '../../src/bookkeeping/owner-custody-fee-contract';
import {parseMoneyAccountFeeReceipt} from '../../src/bookkeeping/money-account-fee-command-contract';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),operation={operationId:id(2),recoveryEpoch:id(3),feeId:id(4),componentId:id(5)};
const evidence={reference:'Synthetic personally funded fee proof',sha256:'a'.repeat(64)};
function fixture(kind:'contribution'|'reimbursement_due'='contribution',personal='2'){
 return {operation,body:{feeId:operation.feeId,componentId:operation.componentId,actualOn:'2026-07-01',channelId:id(6),channelVersion:'1',cents:'5',
  economicFee:{businessId:business,providerNamespace:'synthetic',externalAccountId:id(7),namespace:'ProviderFee',id:'actual-fee-1',normalizationRule:'exact_case_v1'},
  debitEvidence:{namespace:'ProviderDebit',id:'actual-debit-1',rawReference:'Synthetic actual fee debit',confirmation:'Explicitly reviewed actual fee'},feeEvidence:evidence,reason:'Actual fee with reviewed personal remainder',
  selectedSlices:personal==='5'?[]:[{lotId:id(9),offsetCents:'0',cents:'1'},{lotId:id(8),offsetCents:'2',cents:'2'}],
  personalFunding:{kind,cents:personal,mappingId:id(10),confirmed:true,evidence,reason:'Explicit owner funding election'}}};
}
function receipt(personal='2'){
 const input=fixture('reimbursement_due',personal),{debitEvidence:_,selectedSlices,personalFunding,...body}=input.body;void _;
 return {schemaVersion:3,businessId:business,operationId:operation.operationId,eventId:id(11),sourceSha256:'b'.repeat(64),...body,
  custody:{movementId:personal==='5'?null:id(12),cents:personal==='5'?'0':'3',selectedSlices},personalFunding:{...personalFunding,splitId:id(13),originId:id(14),ownerId:id(15),accountId:id(16)}};
}
it.each(['contribution','reimbursement_due'] as const)('preserves the explicit %s election and exact funding total',kind=>{
 const parsed=parseOwnerMixedFeeSave(fixture(kind),business);expect(parsed.body.personalFunding.kind).toBe(kind);expect(parsed.body.selectedSlices.map(row=>row.lotId)).toEqual([id(8),id(9)]);
 expect(parsed.body.cents).toBe('5');expect(Object.isFrozen(parsed.body.personalFunding.evidence)).toBe(true);
});
it('allows an entirely personal fee without inventing custody',()=>{
 expect(parseOwnerMixedFeeSave(fixture('contribution','5'),business).body.selectedSlices).toEqual([]);
 const saved=parseOwnerMixedFeeReceipt(receipt('5'),business,operation);expect(saved.custody).toEqual({movementId:null,cents:'0',selectedSlices:[]});expect(saved.personalFunding.cents).toBe('5');
});
it.each(['0','1','3','9223372036854775808'])('refuses missing/incorrect/overflow personal funding %s',cents=>{
 const input=fixture();input.body.personalFunding.cents=cents;expect(()=>parseOwnerMixedFeeSave(input,business)).toThrow();
});
it('requires confirmation, evidence and an actual contribution or reimbursement election',()=>{
 const input=fixture();expect(()=>parseOwnerMixedFeeSave({...input,body:{...input.body,personalFunding:{...input.body.personalFunding,confirmed:false}}},business)).toThrow();
 expect(()=>parseOwnerMixedFeeSave({...input,body:{...input.body,personalFunding:{...input.body.personalFunding,kind:'loan'}}},business)).toThrow();
 expect(()=>parseOwnerMixedFeeSave({...input,body:{...input.body,personalFunding:{...input.body.personalFunding,evidence:{...evidence,sha256:'unknown'}}}},business)).toThrow();
 const {personalFunding:_,...body}=input.body;void _;expect(()=>parseOwnerMixedFeeSave({operation,body},business)).toThrow();
});
it('does not substitute overlapping custody or accept undeclared expense/bank identities',()=>{
 const input=fixture();input.body.selectedSlices=[{lotId:id(8),offsetCents:'0',cents:'2'},{lotId:id(8),offsetCents:'1',cents:'1'}];expect(()=>parseOwnerMixedFeeSave(input,business)).toThrow();
 for(const extra of [{postedExpenseId:id(20)},{bankMovementId:id(21)}])expect(()=>parseOwnerMixedFeeSave({...fixture(),body:{...fixture().body,...extra}},business)).toThrow();
});
it('retains the personal source lineage and refuses old acknowledgment versions',()=>{
 const saved=receipt(),parsed=parseOwnerMixedFeeReceipt(saved,business,operation);expect(parsed.personalFunding.originId).toBe(id(14));expect(parsed.personalFunding.kind).toBe('reimbursement_due');
 for(const schemaVersion of [1,2,4])expect(()=>parseOwnerMixedFeeReceipt({...saved,schemaVersion},business,operation)).toThrow();
 expect(()=>parseOwnerCustodyFeeReceipt(saved,business,operation)).toThrow();expect(()=>parseMoneyAccountFeeReceipt(saved,business,operation)).toThrow();
});
it('refuses a fabricated zero-custody movement, inconsistent totals and wrong original identity',()=>{
 const personal=receipt('5'),mixed=receipt();
 expect(()=>parseOwnerMixedFeeReceipt({...personal,custody:{...personal.custody,movementId:id(12)}},business,operation)).toThrow();
 expect(()=>parseOwnerMixedFeeReceipt({...mixed,custody:{...mixed.custody,movementId:null}},business,operation)).toThrow();
 expect(()=>parseOwnerMixedFeeReceipt({...mixed,custody:{...mixed.custody,cents:'2'}},business,operation)).toThrow();
 expect(()=>parseOwnerMixedFeeReceipt({...mixed,personalFunding:{...mixed.personalFunding,cents:'1'}},business,operation)).toThrow();
 expect(()=>parseOwnerMixedFeeReceipt({...mixed,feeId:id(22)},business,operation)).toThrow();
 expect(()=>parseOwnerMixedFeeReceipt({...mixed,personalFunding:{...mixed.personalFunding,originId:null}},business,operation)).toThrow();
});
it('preserves epoch-aware absent lookup without making a save automatically retryable',()=>{
 expect(parseOwnerMixedFeeOutcome({state:'absent'},business,operation,operation.recoveryEpoch,'lookup')).toEqual({state:'absent'});
 expect(parseOwnerMixedFeeOutcome({state:'review_required'},business,operation,id(30),'lookup')).toEqual({state:'review_required'});
 expect(()=>parseOwnerMixedFeeOutcome({state:'absent'},business,operation,id(30),'lookup')).toThrow();
 expect(()=>parseOwnerMixedFeeOutcome({state:'absent'},business,operation,operation.recoveryEpoch,'save')).toThrow();
 expect(parseOwnerMixedFeeOutcome({state:'committed',receipt:receipt()},business,operation,operation.recoveryEpoch,'lookup').state).toBe('committed');
});
it('refuses an otherwise valid receipt that changes the reviewed election, mapping or evidence',()=>{
 const save=parseOwnerMixedFeeSave(fixture('reimbursement_due'),business),saved=receipt();
 expect(ownerMixedFeeReceiptMatchesSave(parseOwnerMixedFeeReceipt(saved,business,operation),save)).toBe(true);
 for(const change of [{kind:'contribution'},{mappingId:id(41)},{evidence:{...evidence,sha256:'c'.repeat(64)}},{reason:'Different owner election justification'}]){
  const changed=parseOwnerMixedFeeReceipt({...saved,personalFunding:{...saved.personalFunding,...change}},business,operation);
  expect(ownerMixedFeeReceiptMatchesSave(changed,save)).toBe(false);
 }
 const changed=parseOwnerMixedFeeReceipt({...saved,custody:{...saved.custody,selectedSlices:[{lotId:id(43),offsetCents:'0',cents:'3'}]}},business,operation);
 expect(ownerMixedFeeReceiptMatchesSave(changed,save)).toBe(false);
});
