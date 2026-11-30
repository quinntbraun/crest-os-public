import {expect,it} from 'vitest';
import {parseRecordedIncomeStatementV3} from '../../src/bookkeeping/recorded-income-statement';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const value={schemaVersion:3,businessId:id(1),currency:'USD',timeZone:'UTC',observedAt:'2026-06-06T12:00:00.000000Z',fromOn:'2026-06-01',throughOn:'2026-06-06',coverageStart:'2026-06-01',
 coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates:[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27']},
 controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},
 rows:[{section:'expense',accountId:id(2),code:'5000',name:'Supplies',active:true,debitCents:'200',creditCents:'0',incomeCents:'-200'}],netIncomeCents:'-200'};
const parse=(input:unknown)=>parseRecordedIncomeStatementV3(input,id(1),'2026-06-01','2026-06-06');
it('preserves nonzero actual costs and separately declares verified opening coverage',()=>{
 expect(parse(value)).toMatchObject({schemaVersion:3,openingBalancesIncluded:true,openingSourcesTie:true,rows:value.rows,netIncomeCents:'-200'});
 expect(parse({...value,rows:[],netIncomeCents:'0'}).netIncomeCents).toBe('0');
});
it('rejects incorrect totals, crossed dates, unverified controls and invented opening coverage',()=>{
 for(const input of[{...value,netIncomeCents:'0'},{...value,fromOn:'2026-06-02'},
  {...value,controls:{...value.controls,openingSourcesTie:false}},
  {...value,coverage:{...value.coverage,openingBalancesIncluded:'yes'}},
  {...value,coverage:{...value.coverage,templates:value.coverage.templates.slice(0,-1)}}])expect(()=>parse(input)).toThrow();
});
