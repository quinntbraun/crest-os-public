import {expect,it} from 'vitest';
import {prepareUnclassifiedBankReturnEntry,UnclassifiedBankReturnEntryError} from '../../src/client/unclassified-bank-return-entry';
const input=()=>({channelId:'ac75c320-fac5-4ddd-b884-48d71c57365f',namespace:'statement.bank_176',id:'Synthetic-transaction-123',rawReference:'Synthetic bank completed return',confirmed:true,cents:'110',effectiveOn:'2026-11-02'});
it('retains exact bank identity and positive incoming amount only after explicit receipt confirmation',()=>{
 const result=prepareUnclassifiedBankReturnEntry(input());expect(result).toEqual({channelId:input().channelId,identity:{namespace:input().namespace,id:input().id},rawReference:input().rawReference,confirmedOn:input().effectiveOn,signedCents:'110',providerStatus:'confirmed'});expect(Object.isFrozen(result)).toBe(true);
});
it.each([{channelId:''},{namespace:''},{namespace:'bad namespace'},{namespace:'x'.repeat(81)},{id:''},{id:'x'.repeat(201)},{rawReference:''},{confirmed:false}])('refuses incomplete or unconfirmed receipt evidence %j',change=>{expect(()=>prepareUnclassifiedBankReturnEntry({...input(),...change})).toThrow(UnclassifiedBankReturnEntryError);});
it.each(['0','-110','1.10','900719925474099312345678901234567890'])('refuses an invalid incoming amount %s',cents=>{expect(()=>prepareUnclassifiedBankReturnEntry({...input(),cents})).toThrow();});
it('refuses an invalid date without silently replacing it',()=>{expect(()=>prepareUnclassifiedBankReturnEntry({...input(),effectiveOn:'2026-02-30'})).toThrow();});
it('preserves the exact case and original valid provider reference instead of silently normalizing identity',()=>{
 const result=prepareUnclassifiedBankReturnEntry({...input(),id:'SynTHETIC-123',rawReference:'Original provider description · SynTHETIC-123'});expect(result.identity.id).toBe('SynTHETIC-123');expect(result.rawReference).toBe('Original provider description · SynTHETIC-123');
});
it.each([{id:' SynTHETIC-123 '},{namespace:' statement.bank '},{rawReference:' Original provider reference '}])('refuses invalid surrounding whitespace without silently changing the source %j',change=>{expect(()=>prepareUnclassifiedBankReturnEntry({...input(),...change})).toThrow(UnclassifiedBankReturnEntryError);});
