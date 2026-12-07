// Native links only, never a stored-number rewrite or evidence of contact.
// Apple URL Scheme Reference: PhoneLinks and SMSLinks (no prefilled message).
export function customerPhoneLinks(raw:string|null){
 if(typeof raw!=='string'||raw.length>512||[...raw].some(c=>c.codePointAt(0)!<32||c.codePointAt(0)===127)||!/^\+?[\d ().-]+$/.test(raw.trim()))return null;
 const number=raw.trim().replace(/[\s().-]/g,'');
 if(!/^\+?\d{7,15}$/.test(number))return null;
 return Object.freeze({call:'tel:'+number,text:'sms:'+number});
}
