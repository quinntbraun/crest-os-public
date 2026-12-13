import {it,expect} from 'vitest';
import {verifyUnclassifiedCostCorrectionCapacity as verify} from '../../src/bookkeeping/unclassified-cost-correction-capacity';
it('conserves separate tax and net portions across non-last partial corrections',()=>{
 expect(verify({cents:'5',taxCents:'2'},[{cents:'2',taxCents:'2'},{cents:'1',taxCents:'0'}])).toEqual({reversedTaxCents:'2',reversedNetCents:'1',remainingTaxCents:'0',remainingNetCents:'2',remainingBasisCents:'2'});
});
it('refuses tax over-restoration even while gross capacity remains',()=>{expect(()=>verify({cents:'5',taxCents:'2'},[{cents:'2',taxCents:'2'},{cents:'1',taxCents:'1'}])).toThrow('UNCLASSIFIED_COST_CORRECTION_CAPACITY_REQUIRED');});
it('refuses net over-restoration even while gross capacity remains',()=>{expect(()=>verify({cents:'5',taxCents:'3'},[{cents:'2',taxCents:'0'},{cents:'1',taxCents:'0'}])).toThrow();});
it('preserves cents beyond floating-point precision',()=>{expect(verify({cents:'9007199254740993',taxCents:'1'},[{cents:'9007199254740992',taxCents:'0'}]).remainingBasisCents).toBe('1');});
it.each([{cents:'0',taxCents:'0'},{cents:'1',taxCents:'2'},{cents:'1.0',taxCents:'0'},{cents:'9223372036854775808',taxCents:'0'}])('refuses an invalid original %j',original=>{expect(()=>verify(original,[])).toThrow();});
it('refuses invalid reversal portions',()=>{for(const reverse of [{cents:'1',taxCents:'2'},{cents:'0',taxCents:'0'},{cents:'1',taxCents:'-1'}])expect(()=>verify({cents:'5',taxCents:'2'},[reverse])).toThrow();});
