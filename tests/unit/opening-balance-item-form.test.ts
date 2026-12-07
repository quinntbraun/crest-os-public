import {expect,it} from 'vitest';
import {balanceItemAmount,readOpeningBalanceInstant} from '../../src/app/settings/accounts/opening-balance-item-form';
it('retains the complete signed integer-cent range without floating-point conversion',()=>{
 expect(balanceItemAmount('92233720368547758.07')).toBe('9223372036854775807');
 expect(balanceItemAmount('-92233720368547758.07')).toBe('-9223372036854775807');
 expect(balanceItemAmount('-90071992547409.93')).toBe('-9007199254740993');
 for(const value of ['92233720368547758.08','-92233720368547758.08','1.001','1e2','01.00'])expect(()=>balanceItemAmount(value)).toThrow();
});
it('keeps untouched microseconds and requires an explicit choice during a repeated local hour',()=>{
 const form=new FormData();form.set('at','2026-11-01T01:30:00');
 expect(()=>readOpeningBalanceInstant(form,'at','America/Indiana/Indianapolis',undefined)).toThrow();
 form.set('at-occurrence','2026-11-01T05:30:00.000000Z');
 expect(readOpeningBalanceInstant(form,'at','America/Indiana/Indianapolis','2026-11-01T05:30:00.123456Z')).toBe('2026-11-01T05:30:00.123456Z');
 form.set('at-occurrence','2026-11-01T06:30:00.000000Z');
 expect(readOpeningBalanceInstant(form,'at','America/Indiana/Indianapolis','2026-11-01T05:30:00.123456Z')).toBe('2026-11-01T06:30:00.000000Z');
 form.set('at','2026-03-08T02:30:00');expect(()=>readOpeningBalanceInstant(form,'at','America/Indiana/Indianapolis',undefined)).toThrow();
 form.set('at','2026-05-31T16:00');expect(readOpeningBalanceInstant(form,'at','UTC','2026-05-31T16:00:00.123456Z')).toBe('2026-05-31T16:00:00.123456Z');
});
