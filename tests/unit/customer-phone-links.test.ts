import {it,expect} from 'vitest';
import {customerPhoneLinks} from '../../src/client/customer-phone-links.ts';
it('opens only a number with no message payload or inferred country code',()=>{
 expect(customerPhoneLinks('(317) 555-0123')).toEqual({call:'tel:3175550123',text:'sms:3175550123'});
 expect(customerPhoneLinks('+44 20 7946 0123')).toEqual({call:'tel:+442079460123',text:'sms:+442079460123'});
});
it('leaves unknown, extension and unsafe values as copyable text rather than guessing a recipient',()=>{
 for(const raw of [null,'','Unknown','317-555-0123 ext 4','*123#','+13175550123?body=message','tel:+13175550123','+1317\n?body=x','\n3175550123','12','1'.repeat(16),'31+75550123'])expect(customerPhoneLinks(raw)).toBeNull();
});
