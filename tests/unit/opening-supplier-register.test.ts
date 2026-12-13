import {expect,it} from 'vitest';
import {parseSupplierPayableRegister} from '../../src/bookkeeping/expenses/supplier-payable-register-contract';
import {formatSupplierPayableRegister} from '../../src/bookkeeping/expenses/supplier-payable-register';
import {parseSupplierSettlementOptions} from '../../src/bookkeeping/expenses/supplier-payable-posting-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const row={payableId:id(1),billId:null,vendor:'Existing supplier',incurredOn:'2026-05-01',dueOn:null,overdueDays:null,
 grossCents:'2000',paidCents:'500',remainingCents:'1500',opening:{cutoverId:id(2),billId:id(3),reference:'BILL-1',openedOn:'2026-06-01',unknownDueReason:'Original due date unavailable'}};
const report={schemaVersion:2,scope:'recorded_supplier_payables',businessId:id(4),throughOn:'2026-06-05',openCount:1,rowCount:1,
 outstandingCents:'1500',ledgerPayableCents:'1500',ledgerAgrees:true,sourceSha256:'a'.repeat(64),hasMore:false,rows:[row]};
const parse=(value:unknown)=>parseSupplierPayableRegister(value,id(4),'2026-06-05',null);
it('preserves an actual opening obligation, unknown due date and no invented draft identity',()=>{
 expect(parse(report)).toEqual(report);
 const {opening,...ordinary}=row;void opening;
 const legacy={...report,schemaVersion:1,rows:[{...ordinary,billId:id(5),dueOn:'2026-06-01',overdueDays:4}]};
 expect(parse(legacy)).toEqual(legacy);
});
it('refuses incomplete, mixed, future and falsely quantified unknown due-date metadata',()=>{
 for(const value of[{...report,schemaVersion:1},
  {...report,rows:[{...row,billId:id(5)}]},
  {...report,rows:[{...row,overdueDays:0}]},
  {...report,rows:[{...row,opening:{...row.opening,unknownDueReason:null}}]},
  {...report,rows:[{...row,opening:{...row.opening,openedOn:'2026-06-06'}}]},
  {...report,rows:[{...row,paidCents:'501'}]},
  {...report,rows:[{...row,dueOn:'2026-06-01',overdueDays:4}]}])expect(()=>parse(value)).toThrow();
});
it('exports opening identity and unknown dates explicitly and escapes spreadsheet formulas',()=>{
 const input={...report,rows:[{...row,opening:{...row.opening,reference:'=FORMULA()',unknownDueReason:'@UNKNOWN'}}]};
 const exported=formatSupplierPayableRegister([input],id(4),'2026-06-05');
 expect(exported.csv).toContain('"openingCutoverId","openingBillId","openingReference","openedOn","unknownDueReason"');
 expect(exported.csv).toContain('"\'=FORMULA()"');expect(exported.csv).toContain('"\'@UNKNOWN"');expect(exported.csv).not.toContain('"null"');
 expect(JSON.parse(exported.metadata)).toMatchObject({schemaVersion:2,openingTextEscapes:[{payableId:id(1),column:'openingReference'},{payableId:id(1),column:'unknownDueReason'}]});
});
it('validates settlement review against the exact payable/date and rejects duplicate or unsupported accounts',()=>{
 const value={state:'review',schemaVersion:1,businessId:id(4),payableId:id(1),actualOn:'2026-06-05',remainingCents:'1500',openPeriod:true,
  channels:[{channelId:id(6),version:'1',label:'Approved business checking',kind:'bank'}]};
 const options=(input:unknown)=>parseSupplierSettlementOptions(input,id(4),id(1),'2026-06-05');
 expect(options(value)).toMatchObject({state:'review',remainingCents:'1500'});expect(options({state:'absent'})).toEqual({state:'absent'});
 for(const kind of ['cash','wallet'])expect(options({...value,channels:[{...value.channels[0],kind}]})).toMatchObject({channels:[{kind}]});
 for(const input of[{...value,payableId:id(5)},{...value,actualOn:'2026-06-04'},
  {...value,channels:[...value.channels,...value.channels]},{...value,channels:[{...value.channels[0],kind:'checks'}]}])expect(()=>options(input)).toThrow();
});
