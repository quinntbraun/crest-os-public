import {describe,expect,it} from 'vitest';
import {parseCustomerFundsReport} from '../../src/bookkeeping/customer-funds-report-contract';
import {customerFundsReportCsvRows} from '../../src/client/customer-funds-report-export';

const business='10000000-0000-0000-0000-000000000001';
const date='2026-11-14';
const lot={lotId:'10000000-0000-0000-0000-000000000002',originId:'10000000-0000-0000-0000-000000000003',
  customerId:'10000000-0000-0000-0000-000000000004',customerName:'Fictional customer',heldOn:'2026-11-13',heldCents:'2500'};
const report={schemaVersion:1,businessId:business,throughOn:date,observedAt:'2026-11-14T10:00:00.000001Z',
  timeZone:'America/Indiana/Indianapolis',currency:'USD',lotCount:'1',totalCents:'2500',rows:[lot]};

describe('customer funds report',()=>{
  it('retains separate customers within one opening root and a zero remaining refund limit',()=>{
    const opening={cutoverId:'10000000-0000-0000-0000-000000000010',itemId:'10000000-0000-0000-0000-000000000011',reference:'ORIGINAL-DEPOSIT',openedOn:lot.heldOn,refundableCents:'0'};
    const first={...lot,opening},second={...lot,lotId:'10000000-0000-0000-0000-000000000006',customerId:'10000000-0000-0000-0000-000000000007',customerName:'Another fictional customer',opening:{...opening,itemId:'10000000-0000-0000-0000-000000000012',refundableCents:'1000'}};
    const checked=parseCustomerFundsReport({...report,schemaVersion:2,lotCount:'2',totalCents:'5000',rows:[first,second]},business,date);
    expect(checked).toMatchObject({includesOpening:true,totalCents:'5000',rows:[first,second]});
    const csv=customerFundsReportCsvRows(checked);expect(csv.at(-2)?.at(-1)).toBe('0');expect(csv.at(-1)?.at(-1)).toBe('1000');
    expect(csv.flat()).toContain('Opening cutover ID');expect(csv.flat()).toContain('ORIGINAL-DEPOSIT');
    for(const row of [{...first,opening:{...opening,refundableCents:'2501'}},{...first,opening:{...opening,openedOn:date}},
      {...first,opening:{...opening,paymentId:lot.customerId}},{...first,opening:{...opening,itemId:'bad'}}]){
      expect(()=>parseCustomerFundsReport({...report,schemaVersion:2,rows:[row]},business,date)).toThrow();
    }
    expect(()=>parseCustomerFundsReport({...report,rows:[first]},business,date)).toThrow();
  });
  it('retains held cents and funding lineage',()=>{
    expect(parseCustomerFundsReport(report,business,date)).toMatchObject({totalCents:'2500',rows:[lot],truncated:false,observedAt:report.observedAt,timeZone:report.timeZone});
    expect(parseCustomerFundsReport({...report,lotCount:'0',totalCents:'0',rows:[]},business,null).rows).toEqual([]);
  });

  it('rejects invalid totals, date, tenant, repeated lot and future rows',()=>{
    expect(()=>parseCustomerFundsReport({...report,totalCents:'2499'},business,date)).toThrow();
    expect(()=>parseCustomerFundsReport(report,business,'2026-11-13')).toThrow();
    expect(()=>parseCustomerFundsReport(report,lot.customerId,date)).toThrow();
    expect(()=>parseCustomerFundsReport({...report,lotCount:'2',totalCents:'5000',rows:[lot,lot]},business,date)).toThrow();
    expect(()=>parseCustomerFundsReport({...report,rows:[{...lot,heldOn:'2026-11-15'}]},business,date)).toThrow();
  });

  it('requires a positive unlisted balance for each omitted lot',()=>{
    const rows=Array.from({length:100},(_,i)=>({...lot,heldCents:'1',lotId:'10000000-0000-0000-0000-'+String(i).padStart(12,'0')}));
    const page={...report,rows,lotCount:'102',totalCents:'102'};
    expect(parseCustomerFundsReport(page,business,date).truncated).toBe(true);
    expect(()=>parseCustomerFundsReport({...page,totalCents:'101'},business,date)).toThrow();
  });
});
