import {expect,it} from 'vitest';
import {prepareUnclassifiedTransferEntry as prepare,UnclassifiedTransferEntryError} from '../../src/client/unclassified-transfer-entry';
import {id} from '../support/unclassified-money-fixture';
const sourceChannelId=id(),destinationChannelId=id();
it('preserves an unknown fee rather than inventing zero or recording receipt',()=>{expect(prepare({sourceChannelId,destinationChannelId,feeExpectationCents:null})).toEqual({destinationChannelId,feeExpectationCents:null});});
it('keeps a known zero expectation distinct from unknown without posting a fee',()=>{expect(prepare({sourceChannelId,destinationChannelId,feeExpectationCents:'0'}).feeExpectationCents).toBe('0');});
it.each([['transfer-destination',{destinationChannelId:sourceChannelId}],['transfer-destination',{destinationChannelId:'invalid'}],['transfer-destination',{sourceChannelId:'invalid'}],['transfer-fee',{feeExpectationCents:'-1'}],['transfer-fee',{feeExpectationCents:'1.5'}]] as const)('identifies %s for an unsafe transfer entry', (field,change)=>{
 try{prepare({sourceChannelId,destinationChannelId,feeExpectationCents:null,...change});throw Error('INVALID_TRANSFER_ACCEPTED');}catch(error){expect(error).toBeInstanceOf(UnclassifiedTransferEntryError);expect((error as UnclassifiedTransferEntryError).field).toBe(field);}
});
