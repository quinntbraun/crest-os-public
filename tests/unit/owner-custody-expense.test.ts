import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseCustodyExpenseSlices,parseOwnerCustodyExpenseResult} from '../../src/bookkeeping/expenses/owner-custody-expense-contract';
import {parseSameDayExpenseResult} from '../../src/bookkeeping/expenses/same-day-expense-contract';
import {saveOwnerCustodyExpense} from '../../src/bookkeeping/expenses/owner-custody-expense-command';
import {parseMixedOwnerExpenseResult} from '../../src/bookkeeping/expenses/mixed-owner-expense-contract';
import {saveMixedOwnerExpense} from '../../src/bookkeeping/expenses/mixed-owner-expense-command';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const business=id(1),reference={operationId:id(2),recoveryEpoch:id(3),postedExpenseId:id(4)},selectedSlices=[{lotId:id(5),offsetCents:'0',cents:'100'}];
 const expense={reference,expenseId:id(6),expenseRevision:'1',channelId:id(7),channelVersion:'1',mappingId:id(8),incurredOn:'2026-06-02',paidOn:'2026-06-02',purchaseTaxTreatment:'none',purchaseTaxCents:'0',receiptId:null,missingReceiptReason:'Synthetic missing paper receipt',unknownVendorReason:null,reviewReason:'Synthetic business-only purchase',externalIdentity:{namespace:'Purchase',id:'Synthetic-1',rawReference:'Synthetic confirmed debit'}};
 const receipt={schemaVersion:2,businessId:business,postedExpenseId:reference.postedExpenseId,expenseId:expense.expenseId,expenseRevision:'1',eventId:id(9),incurredOn:expense.incurredOn,paidOn:expense.paidOn,grossCents:'100',purchaseTaxCents:'0',purchaseTaxTreatment:'none',mappingId:expense.mappingId,expenseAccountId:id(10),channelVersionId:id(11),moneyAccountId:id(12),externalEvidenceId:id(13),moneyMovementId:null as string|null,receiptId:null,receiptRevision:null,missingReceiptReason:expense.missingReceiptReason,unknownVendorReason:null,custody:{movementId:id(14),selectedSlices:structuredClone(selectedSlices),cents:'100'}};
 return {business,reference,input:{expense,selectedSlices},wire:{state:'committed',receipt},args:['hash',id(15),id(16),'issuer',id(17),id(18),'deadline',business]};
}
it('requires explicit custody provenance and keeps legacy bank receipt admission closed',()=>{
 const {wire,business,reference}=fixture(),result=parseOwnerCustodyExpenseResult(wire,business,reference);expect(result.state).toBe('committed');expect(Object.isFrozen(result)).toBe(true);expect(()=>parseSameDayExpenseResult(wire,business,reference)).toThrow();
});
it.each(['overlap','bank','gross','movement','business','post','version','extra'])('refuses a forged %s expense acknowledgment',kind=>{
 const {wire,business,reference}=fixture(),r=wire.receipt;
 if(kind==='overlap')r.custody.selectedSlices=[{lotId:id(5),offsetCents:'0',cents:'50'},{lotId:id(5),offsetCents:'25',cents:'50'}];
 if(kind==='bank')r.moneyMovementId=id(99);if(kind==='gross')r.grossCents='99';if(kind==='movement')r.custody.movementId='bad';
 if(kind==='business')r.businessId=id(99);if(kind==='post')r.postedExpenseId=id(99);if(kind==='version')r.schemaVersion=1;if(kind==='extra')Object.assign(r.custody,{automaticFunding:true});
 expect(()=>parseOwnerCustodyExpenseResult(wire,business,reference)).toThrow();
});
it('permits adjacent exact ranges and refuses overflowing or unknown slices',()=>{
 expect(parseCustodyExpenseSlices([{lotId:id(5),offsetCents:'0',cents:'50'},{lotId:id(5),offsetCents:'50',cents:'50'}])).toHaveLength(2);
 expect(()=>parseCustodyExpenseSlices([{lotId:id(5),offsetCents:'9223372036854775807',cents:'1'}])).toThrow();
 expect(()=>parseCustodyExpenseSlices([{lotId:id(5),offsetCents:'0',cents:'100',automatic:true}])).toThrow();
});
it('seals selected funds before I/O and requires the exact original selection in acknowledgment',async()=>{
 const {wire,business,reference,input,args}=fixture();let calls=0;
 const saved=await saveOwnerCustodyExpense(async(sql,values)=>{calls++;expect(sql).toContain('post_fictional_custody_same_day_expense(');expect(values).toHaveLength(26);expect(JSON.parse(values[25] as string)[0].offsetCents).toBe('0');input.selectedSlices[0]!.offsetCents='100';return wire;},args,business,reference.recoveryEpoch,input);
 expect(saved.state).toBe('committed');expect(calls).toBe(1);
 await expect(saveOwnerCustodyExpense(async()=>wire,args,business,reference.recoveryEpoch,input)).rejects.toThrow();
});

function mixedFixture(kind:'contribution'|'reimbursement_due'='reimbursement_due'){
 const f=fixture(),selectedSlices=[{lotId:id(5),offsetCents:'0',cents:'60'}],personalFunding={kind,cents:'40',mappingId:id(20),confirmed:true,evidence:{reference:'Synthetic explicitly elected owner funding',sha256:'b'.repeat(64)},reason:'Synthetic owner classification approval'};
 return {...f,input:{...f.input,selectedSlices,personalFunding},wire:{...f.wire,receipt:{...f.wire.receipt,schemaVersion:3,custody:{...f.wire.receipt.custody,movementId:f.wire.receipt.custody.movementId as string|null,cents:'60',selectedSlices:structuredClone(selectedSlices)},personalFunding:{...personalFunding,splitId:id(21),originId:id(22),ownerId:id(23),accountId:id(24)}}}};
}
it.each(['contribution','reimbursement_due'] as const)('preserves the explicit %s origin and exact funding total',kind=>{
 const f=mixedFixture(kind),result=parseMixedOwnerExpenseResult(f.wire,f.business,f.reference);expect(result.state).toBe('committed');
 expect(()=>parseOwnerCustodyExpenseResult(f.wire,f.business,f.reference)).toThrow();expect(()=>parseSameDayExpenseResult(f.wire,f.business,f.reference)).toThrow();
});
it('requires no custody movement or selections when the owner funds the whole expense',()=>{
 const f=mixedFixture();f.wire.receipt.custody={movementId:null,cents:'0',selectedSlices:[]};f.wire.receipt.personalFunding.cents='100';
 expect(parseMixedOwnerExpenseResult(f.wire,f.business,f.reference).state).toBe('committed');f.wire.receipt.custody.movementId=id(99);expect(()=>parseMixedOwnerExpenseResult(f.wire,f.business,f.reference)).toThrow();
});
it.each(['consent','sum','origin','evidence','custody','account'])('refuses a forged mixed funding %s',kind=>{
 const f=mixedFixture(),r=f.wire.receipt;
 if(kind==='consent')r.personalFunding.confirmed=false;if(kind==='sum')r.personalFunding.cents='39';if(kind==='origin')r.personalFunding.originId='bad';
 if(kind==='evidence')r.personalFunding.evidence.sha256='bad';if(kind==='custody')r.custody.selectedSlices=[];if(kind==='account')r.personalFunding.accountId=r.moneyAccountId;
 expect(()=>parseMixedOwnerExpenseResult(f.wire,f.business,f.reference)).toThrow();
});
it('seals the personal funding choice and refuses a substituted classification on acknowledgment',async()=>{
 const f=mixedFixture();let calls=0;
 expect((await saveMixedOwnerExpense(async(sql,values)=>{calls++;expect(sql).toContain('post_fictional_mixed_owner_expense(');expect(values).toHaveLength(27);expect(JSON.parse(values[26] as string).kind).toBe('reimbursement_due');f.input.personalFunding.kind='contribution';return f.wire;},f.args,f.business,f.reference.recoveryEpoch,f.input)).state).toBe('committed');
 expect(calls).toBe(1);await expect(saveMixedOwnerExpense(async()=>f.wire,f.args,f.business,f.reference.recoveryEpoch,f.input)).rejects.toThrow();
});
