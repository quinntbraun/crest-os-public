import {it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CustomerPhoneActions} from '../../src/app/customers/customer-phone-actions';
const props={name:'Fictional customer',phone:'317-555-0123',optedOut:false,dirty:false,busy:false};
it('provides explicit native links without sending, prefilled content or sent evidence',()=>{
 const html=renderToStaticMarkup(createElement(CustomerPhoneActions,props));expect(html).toContain('href="tel:3175550123"');expect(html).toContain('href="sms:3175550123"');expect(html).not.toContain('?body');expect(html).toContain('Nothing is sent or marked sent.');
});
it('does not provide shortcuts for opted-out customers, pending edits, busy state or unknown numbers',()=>{
 for(const change of [{optedOut:true},{dirty:true},{busy:true},{phone:'Unknown'},{phone:null}]){
  const html=renderToStaticMarkup(createElement(CustomerPhoneActions,{...props,...change}));expect(html).not.toContain('href="tel:');expect(html).not.toContain('href="sms:');
 }
 expect(renderToStaticMarkup(createElement(CustomerPhoneActions,{...props,dirty:true}))).toContain('Save or discard edits');
});
