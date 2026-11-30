import {expect,it,vi} from 'vitest';
import {reconcileSupplierOriginalEligibility} from '../../src/client/supplier-original-eligibility';
const signal=()=>new AbortController().signal;
const published=(value:string)=>value==='available';
it('keeps an already published original accessible without a cancellation lookup',async()=>{
 const cancelled=vi.fn(),readOriginal=vi.fn();
 expect(await reconcileSupplierOriginalEligibility({current:'available',published,cancelled,readOriginal,signal:signal()})).toEqual({state:'available',original:'available'});
 expect(cancelled).not.toHaveBeenCalled();expect(readOriginal).not.toHaveBeenCalled();
});
it('rechecks publication after cancellation and preserves the original when publication won',async()=>{
 const calls:string[]=[];
 expect(await reconcileSupplierOriginalEligibility({current:'reserved',published,cancelled:async()=>{calls.push('cancelled');return true;},readOriginal:async()=>{calls.push('publication');return 'available';},signal:signal()})).toEqual({state:'available',original:'available'});
 expect(calls).toEqual(['cancelled','publication']);
});
it.each(['reserved','absent'])('stops an unpublished %s upload after authoritative cancellation',async current=>{
 expect(await reconcileSupplierOriginalEligibility({current,published,cancelled:async()=>true,readOriginal:async()=>current,signal:signal()})).toEqual({state:'cancelled',original:current});
});
it('does not change a pending upload when the bill remains active',async()=>{
 const readOriginal=vi.fn();expect(await reconcileSupplierOriginalEligibility({current:'reserved',published,cancelled:async()=>false,readOriginal,signal:signal()})).toEqual({state:'writable',original:'reserved'});expect(readOriginal).not.toHaveBeenCalled();
});
it('does not infer cancellation or proceed when the status lookup fails',async()=>{
 const readOriginal=vi.fn();await expect(reconcileSupplierOriginalEligibility({current:'reserved',published,cancelled:async()=>{throw Error('offline');},readOriginal,signal:signal()})).rejects.toThrow('offline');expect(readOriginal).not.toHaveBeenCalled();
});
it('discards a late result after the screen is cleared',async()=>{
 const controller=new AbortController(),readOriginal=vi.fn();await expect(reconcileSupplierOriginalEligibility({current:'reserved',published,cancelled:async()=>{controller.abort();return true;},readOriginal,signal:controller.signal})).rejects.toThrow();expect(readOriginal).not.toHaveBeenCalled();
});
