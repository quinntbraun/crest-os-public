import {customerDate} from '../../customer/customer-contract.ts';
import {expenseCheck as check,expenseDate,expenseExact as exact,expenseId} from './expense-contract.ts';

const reportFields=['schemaVersion','scope','businessId','throughOn','openCount','rowCount','outstandingCents','ledgerPayableCents',
 'ledgerAgrees','sourceSha256','hasMore','rows'] as const;
export const supplierPayableRegisterColumns=['payableId','billId','vendor','incurredOn','dueOn','overdueDays','grossCents','paidCents','remainingCents'] as const;
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const cents=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,23})$/.test(value);
const amount=(value:unknown):value is string=>cents(value)&&!value.startsWith('-');
const hasControl=(value:string)=>[...value].some(character=>{
 const code=character.charCodeAt(0);
 return code<32||code===127;
});

function parsePayable(value:unknown,throughOn:string,allowOpening:boolean){
 const opening=allowOpening&&typeof value==='object'&&value!==null&&'opening' in value;
 check(exact(value,[...supplierPayableRegisterColumns,...(opening?['opening']:[])])&&expenseId(value.payableId)
  &&(opening?value.billId===null:expenseId(value.billId))&&typeof value.vendor==='string'
  &&value.vendor.length>0&&[...value.vendor].length<=200&&value.vendor===value.vendor.trim()&&!hasControl(value.vendor)
  &&expenseDate(value.incurredOn)&&value.incurredOn<=throughOn&&(customerDate(value.dueOn)||opening&&value.dueOn===null)
  &&(count(value.overdueDays)||opening&&value.overdueDays===null)
  &&amount(value.grossCents)&&value.grossCents!=='0'&&amount(value.paidCents)&&amount(value.remainingCents)
  &&BigInt(value.paidCents)+BigInt(value.remainingCents)===BigInt(value.grossCents));
 const overdueDays=value.remainingCents==='0'?0:value.dueOn===null?null:Math.max(0,(Date.parse(throughOn)-Date.parse(value.dueOn))/86400000);
 check(value.overdueDays===overdueDays);
 const row={payableId:value.payableId,billId:value.billId,vendor:value.vendor,incurredOn:value.incurredOn,dueOn:value.dueOn,
  overdueDays,grossCents:value.grossCents,paidCents:value.paidCents,remainingCents:value.remainingCents};
 if(opening){
  const source=value.opening;
  check(exact(source,['cutoverId','billId','reference','openedOn','unknownDueReason'])&&expenseId(source.cutoverId)&&expenseId(source.billId)
   &&typeof source.reference==='string'&&source.reference.length>0&&[...source.reference].length<=200
   &&source.reference===source.reference.trim()&&!hasControl(source.reference)
   &&expenseDate(source.openedOn)&&source.openedOn>=value.incurredOn&&source.openedOn<=throughOn
   &&(value.dueOn===null?typeof source.unknownDueReason==='string'&&source.unknownDueReason.length>0
    &&source.unknownDueReason===source.unknownDueReason.trim()&&[...source.unknownDueReason].length<=1000&&!hasControl(source.unknownDueReason)
    :source.unknownDueReason===null));
  return {...row,billId:null,opening:{cutoverId:source.cutoverId,billId:source.billId,reference:source.reference,
   openedOn:source.openedOn,unknownDueReason:typeof source.unknownDueReason==='string'?source.unknownDueReason:null}};
 }
 check(expenseId(value.billId)&&customerDate(value.dueOn));
 const ordinary={...row,billId:value.billId,dueOn:value.dueOn};
 return ordinary as typeof ordinary & {opening?:undefined};
}

export function parseSupplierPayableRegister(value:unknown,businessId:string,requestedOn:string|null,afterPayable:string|null){
 check(expenseId(businessId)&&(afterPayable===null||expenseId(afterPayable))&&exact(value,reportFields)
  &&(value.schemaVersion===1||value.schemaVersion===2)&&value.scope==='recorded_supplier_payables'&&value.businessId===businessId&&expenseDate(value.throughOn)&&(requestedOn===null||value.throughOn===requestedOn)
  &&count(value.openCount)&&count(value.rowCount)&&value.openCount<=value.rowCount&&amount(value.outstandingCents)
  &&cents(value.ledgerPayableCents)&&value.ledgerAgrees===(value.outstandingCents===value.ledgerPayableCents)
  &&typeof value.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(value.sourceSha256)&&typeof value.hasMore==='boolean'
  &&Array.isArray(value.rows)&&value.rows.length<=50&&value.rows.length<=value.rowCount&&(!value.hasMore||value.rows.length===50));
 const throughOn=value.throughOn;
 let cursor=afterPayable;
 const rows=value.rows.map((item:unknown)=>{
  const row=parsePayable(item,throughOn,value.schemaVersion===2);
  check(cursor===null||cursor<row.payableId);
  cursor=row.payableId;
  return row;
 });
 const {scope,openCount,rowCount,outstandingCents,ledgerPayableCents,ledgerAgrees,sourceSha256,hasMore}=value;
 return {schemaVersion:value.schemaVersion,scope,businessId,throughOn,openCount,rowCount,outstandingCents,ledgerPayableCents,ledgerAgrees,sourceSha256,hasMore,rows};
}
