import {customerDate,customerDisplayName,customerInstant,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';

const nonnegative=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
const pageSize=100n;

export function parseCustomerFundsReport(value:unknown,businessId:string,throughOn:string|null){
  check(exact(value,['schemaVersion','businessId','throughOn','observedAt','timeZone','currency','lotCount','totalCents','rows'])
    &&(value.schemaVersion===1||value.schemaVersion===2)&&customerUuid(businessId)&&value.businessId===businessId&&value.currency==='USD'
    &&customerDate(value.throughOn)&&(throughOn===null||value.throughOn===throughOn)&&customerInstant(value.observedAt)
    &&typeof value.timeZone==='string'&&/^[A-Za-z_0-9+\-/]{1,80}$/.test(value.timeZone)
    &&nonnegative(value.lotCount)&&nonnegative(value.totalCents)&&Array.isArray(value.rows));
  const date=value.throughOn;
  const count=BigInt(value.lotCount);
  const shown=BigInt(value.rows.length);
  check(shown===(count>pageSize?pageSize:count));
  const lotIds=new Set<string>();
  let previous='';
  let shownCents=0n;
  const rows=value.rows.map((row:unknown)=>{
    const opening=value.schemaVersion===2&&typeof row==='object'&&row!==null&&'opening' in row;
    check(exact(row,['lotId','originId','customerId','customerName','heldOn','heldCents',...(opening?['opening']:[])])
      &&customerUuid(row.lotId)&&customerUuid(row.originId)&&customerUuid(row.customerId)
      &&customerDisplayName(row.customerName)&&customerDate(row.heldOn)&&row.heldOn<=date
      &&nonnegative(row.heldCents)&&row.heldCents!=='0');
    const order=row.heldOn+row.lotId;
    check(order>previous&&!lotIds.has(row.lotId));
    previous=order;
    lotIds.add(row.lotId);
    shownCents+=BigInt(row.heldCents);
    const common={lotId:row.lotId,originId:row.originId,customerId:row.customerId,customerName:row.customerName,
      heldOn:row.heldOn,heldCents:row.heldCents};
    if(opening){
      const source=row.opening;
      check(exact(source,['cutoverId','itemId','reference','openedOn','refundableCents'])&&customerUuid(source.cutoverId)&&customerUuid(source.itemId)
        &&financeAccountReviewReason(source.reference)&&[...source.reference].length<=200&&source.openedOn===row.heldOn
        &&nonnegative(source.refundableCents)&&BigInt(source.refundableCents)<=BigInt(row.heldCents));
      return {...common,opening:{cutoverId:source.cutoverId,itemId:source.itemId,reference:source.reference,openedOn:row.heldOn,refundableCents:source.refundableCents}};
    }
    return common as typeof common & {opening?:undefined};
  });
  const truncated=count>shown;
  const total=BigInt(value.totalCents);
  check(truncated?total>=shownCents+count-shown:total===shownCents);
  return {throughOn:date,observedAt:value.observedAt,timeZone:value.timeZone,lotCount:value.lotCount,totalCents:value.totalCents,rows,truncated,includesOpening:value.schemaVersion===2};
}
