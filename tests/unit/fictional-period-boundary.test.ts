import {expect,it,vi} from 'vitest';
import {fictionalPeriodBoundary} from '../support/fictional-period-boundary.mjs';
const missing=()=>Object.assign(new Error('ACCOUNTING_OPEN_PERIOD_REQUIRED'),{code:'23514'});
it.each([['2026-11-30','2026-12-01'],['2026-12-31','2027-01-01']])('continues a rolled-back fictional invoice across %s to %s',async(initialOn,current)=>{
 const perform=vi.fn().mockRejectedValueOnce(missing()).mockResolvedValueOnce('reviewed receipt'),openMonth=vi.fn(async()=>{});
 expect(await fictionalPeriodBoundary({perform,initialOn,businessOn:async()=>current,openMonth})).toBe('reviewed receipt');expect(openMonth).toHaveBeenCalledExactlyOnceWith(current.slice(0,7)+'-01');expect(perform).toHaveBeenCalledTimes(2);
});
it.each(['2026-11-30','2026-11-29','2026-11-31','unreviewed'])('refuses a closed/same-month/backward/invalid date %s',async current=>{
 const error=missing(),perform=vi.fn().mockRejectedValue(error),openMonth=vi.fn(async()=>{});
 await expect(fictionalPeriodBoundary({perform,initialOn:'2026-11-30',businessOn:async()=>current,openMonth})).rejects.toBe(error);expect(openMonth).not.toHaveBeenCalled();expect(perform).toHaveBeenCalledTimes(1);
});
it.each([Object.assign(new Error('connection lost'),{code:'ECONNRESET'}),Object.assign(new Error('ACCOUNTING_PERIOD_CLOSED'),{code:'23514'})])('never retries a transport failure or another accounting refusal',async error=>{
 const perform=vi.fn().mockRejectedValue(error),openMonth=vi.fn(async()=>{}),businessOn=vi.fn(async()=>'2026-12-01');
 await expect(fictionalPeriodBoundary({perform,initialOn:'2026-11-30',businessOn,openMonth})).rejects.toBe(error);expect(businessOn).not.toHaveBeenCalled();expect(openMonth).not.toHaveBeenCalled();expect(perform).toHaveBeenCalledTimes(1);
});
it('propagates a second refusal without another retry',async()=>{
 const error=missing(),perform=vi.fn().mockRejectedValue(error),openMonth=vi.fn(async()=>{});
 await expect(fictionalPeriodBoundary({perform,initialOn:'2026-11-30',businessOn:async()=>'2026-12-01',openMonth})).rejects.toBe(error);expect(perform).toHaveBeenCalledTimes(2);expect(openMonth).toHaveBeenCalledTimes(1);
});
