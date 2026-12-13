import {customerDate,customerInstant,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,requireFinanceAccount as check} from './finance-account-contract.ts';

export const receivableAgingBuckets=['current','days1To30','days31To60','days61To90','days91Plus'] as const;
const nonnegative=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,29})$/.test(value);
const pageSize=100;
const bucket=(days:number)=>days===0?'current':days<=30?'days1To30':days<=60?'days31To60':days<=90?'days61To90':'days91Plus';

export function parseReceivableAging(value:unknown,businessId:string,throughOn:string|null){
  check(exact(value,['schemaVersion','businessId','throughOn','observedAt','timeZone','currency','scope','itemCount','totalCents','buckets','rows'])
    &&(value.schemaVersion===1||value.schemaVersion===2||value.schemaVersion===3)&&customerUuid(businessId)&&value.businessId===businessId&&value.currency==='USD'
    &&value.scope===(value.schemaVersion!==1?'posted-receivables':'posted-invoices')&&customerDate(value.throughOn)&&(throughOn===null||value.throughOn===throughOn)
    &&customerInstant(value.observedAt)&&typeof value.timeZone==='string'&&/^[A-Za-z_0-9+\-/]{1,80}$/.test(value.timeZone)
    &&nonnegative(value.itemCount)&&nonnegative(value.totalCents)&&exact(value.buckets,receivableAgingBuckets)
    &&Array.isArray(value.rows));
  const date=value.throughOn;
  const itemCount=BigInt(value.itemCount);
  const buckets=value.buckets;
  check(BigInt(value.rows.length)===(itemCount>BigInt(pageSize)?BigInt(pageSize):itemCount));
  const shown={current:0n,days1To30:0n,days31To60:0n,days61To90:0n,days91Plus:0n};
  const invoiceIds=new Set<string>();
  const receivableIds=new Set<string>();
  const openingIds=new Set<string>();
  let previous='';
  const rows=value.rows.map((row:unknown)=>{
    const failed=value.schemaVersion===3&&typeof row==='object'&&row!==null&&'failure' in row;
    const opening=value.schemaVersion!==1&&typeof row==='object'&&row!==null&&'opening' in row;
    check(exact(row,['receivableId','invoiceId','invoiceNumber','customerId','customerName','issuedOn','dueOn','outstandingCents','daysOverdue',...(opening?['opening']:failed?['failure']:[])])
      &&customerUuid(row.receivableId)&&customerUuid(row.customerId)
      &&financeAccountReviewReason(row.customerName)&&customerDate(row.dueOn)
      &&nonnegative(row.outstandingCents)&&row.outstandingCents!=='0');
    const days=Math.max(0,(Date.parse(date)-Date.parse(row.dueOn))/86400000);
    const order=row.dueOn+row.receivableId;
    check(row.daysOverdue===days&&!receivableIds.has(row.receivableId)&&order>previous);
    receivableIds.add(row.receivableId);
    previous=order;
    shown[bucket(days)]+=BigInt(row.outstandingCents);
    const common={receivableId:row.receivableId,customerId:row.customerId,customerName:row.customerName,
      dueOn:row.dueOn,outstandingCents:row.outstandingCents,daysOverdue:days};
    if(opening||failed){
      const source=failed?row.failure:row.opening;
      check(row.invoiceId===null&&row.invoiceNumber===null&&row.issuedOn===null
        &&exact(source,['originId','cutoverId','reference','openedOn'])&&customerUuid(source.originId)&&customerUuid(source.cutoverId)
        &&financeAccountReviewReason(source.reference)&&customerDate(source.openedOn)&&source.openedOn<=date&&!openingIds.has(source.originId));
      openingIds.add(source.originId);
      check(!failed||source.originId===row.receivableId);
      const detail={originId:source.originId,cutoverId:source.cutoverId,reference:source.reference,openedOn:source.openedOn};
      return {...common,invoiceId:null,invoiceNumber:null,issuedOn:null,...(failed ? {failure:detail} as {failure:typeof detail;opening?:never}
          : {opening:detail} as {opening:typeof detail;failure?:never})};
    }
    check(customerUuid(row.invoiceId)&&!invoiceIds.has(row.invoiceId)&&typeof row.invoiceNumber==='string'
      &&/^[A-Za-z0-9][A-Za-z0-9-]{0,79}-[1-9][0-9]{0,18}$/.test(row.invoiceNumber)
      &&customerDate(row.issuedOn)&&row.issuedOn<=date&&row.issuedOn<=row.dueOn);
    invoiceIds.add(row.invoiceId);
    const ordinary={...common,invoiceId:row.invoiceId,invoiceNumber:row.invoiceNumber,issuedOn:row.issuedOn};
    return ordinary as typeof ordinary & {opening?:undefined;failure?:undefined};
  });
  const truncated=itemCount>BigInt(rows.length);
  let total=0n;
  for(const key of receivableAgingBuckets){
    const amount=buckets[key];
    check(nonnegative(amount));
    const cents=BigInt(amount);
    check(truncated?cents>=shown[key]:cents===shown[key]);
    total+=cents;
  }
  check(total===BigInt(value.totalCents)&&(!truncated||total>Object.values(shown).reduce((sum,amount)=>sum+amount,0n)));
  return {throughOn:date,observedAt:value.observedAt,timeZone:value.timeZone,totalCents:value.totalCents,
    itemCount:value.itemCount,buckets:buckets as Record<typeof receivableAgingBuckets[number],string>,rows,truncated,includesOpening:value.schemaVersion!==1,...(value.schemaVersion===3?{includesLegacy:true as const}:{})};
}
