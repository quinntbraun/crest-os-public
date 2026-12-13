'use client';
import {customerPhoneLinks} from '../../client/customer-phone-links';
export function CustomerPhoneActions({name,phone,optedOut,dirty,busy}:{name:string;phone:string|null;optedOut:boolean;dirty:boolean;busy:boolean}){
 const links=customerPhoneLinks(phone);if(!links||optedOut)return null;
 if(dirty)return <p className="field-help">Save or discard edits before opening Phone or Messages.</p>;
 if(busy)return null;
 return <div className="customer-contact-actions"><a href={links.call} aria-label={'Call '+name}>Call</a><a href={links.text} aria-label={'Text '+name}>Text</a><span className="field-help">Opens your device’s app. Nothing is sent or marked sent.</span></div>;
}
