import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountCode,financeAccountReviewReason,parseFinanceAccountIdentity} from './finance-account-contract.ts';
import type {PeriodCloseCostBinding} from './period-close-cost-contract.ts';

type Binding=Omit<PeriodCloseCostBinding,'openingBoundary'>;
const legacy='crest.period-close-suspense-inventory.v1';
const typed='crest.period-close-suspense-inventory.v2';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_SUSPENSE_REVIEW_REQUIRED');}
const cents=(v:unknown):v is string=>typeof v==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(v);

function openItems(rows:unknown){
  require(Array.isArray(rows)&&rows.length<=2000);
  let prior='';
  return Object.freeze(rows.map(item=>{
    const cash=!!item&&typeof item==='object'&&'physicalCashCount' in item&&item.physicalCashCount===true;
    require(exact(item,['itemId','accountId','kind','remainingCents',...(cash?['physicalCashCount']:[])])&&customerUuid(item.itemId)&&item.itemId>prior
      &&customerUuid(item.accountId)&&(item.kind==='outflow'||item.kind==='inflow')&&customerVersion(item.remainingCents));
    prior=item.itemId;
    return Object.freeze({itemId:item.itemId,accountId:item.accountId,kind:item.kind,remainingCents:item.remainingCents,
      ...(cash?{physicalCashCount:true as const}:{})});
  }));
}

export function parsePeriodCloseSuspenseInventoryWire(value:unknown,binding:Binding){
  const {businessId,periodId,generation,startsOn,throughOn,timeZone,state}=binding;
  require(customerUuid(businessId)&&customerUuid(periodId)&&customerVersion(generation,true)
    &&customerDate(startsOn)&&customerDate(throughOn)&&startsOn<=throughOn&&(state==='open'||state==='locked')
    &&(BigInt(generation)%2n===1n)===(state==='locked'));
  const resolved=!!value&&typeof value==='object'&&'profile'in value&&value.profile===typed;
  require(exact(value,['profile','businessId','periodId','periodGeneration','periodState','startsOn','throughOn',
    'timeZone','rows','knownSuspenseAccountsRead','typedResolutionSupported','completeExceptionInventory',
    'lockAuthorized','lockPerformed','sourceSha256',...(resolved?['openItems']:[])])
    &&value.profile===(resolved?typed:legacy)&&value.businessId===businessId&&value.periodId===periodId
    &&value.periodGeneration===generation&&value.periodState===state&&value.startsOn===startsOn&&value.throughOn===throughOn
    &&value.timeZone===timeZone&&value.knownSuspenseAccountsRead===true&&value.typedResolutionSupported===resolved
    &&value.completeExceptionInventory===false&&value.lockAuthorized===false&&value.lockPerformed===false
    &&typeof value.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(value.sourceSha256)&&Array.isArray(value.rows)&&value.rows.length<=512);
  const items=openItems(resolved?value.openItems:[]);
  const totals=new Map<string,bigint>();
  for(const item of items){
    const delta=BigInt(item.remainingCents)*(item.kind==='outflow'?1n:-1n);
    const previous=totals.get(item.accountId)??0n;
    require(!previous||previous*delta>0n);
    totals.set(item.accountId,previous+delta);
  }
  const lineIds=new Set<string>();
  let previous='';
  const rows=value.rows.map(row=>{
    require(exact(row,['accountId','code','name','accountType','normalSide','controlKind','reportRole','active',
      'version','netDebitCents','lines'])&&customerUuid(row.accountId)&&row.accountId>previous&&financeAccountCode(row.code)
      &&financeAccountReviewReason(row.name)&&[...row.name].length<=200&&typeof row.active==='boolean'
      &&customerVersion(row.version)&&cents(row.netDebitCents)&&Array.isArray(row.lines)&&row.lines.length<=2000);
    previous=row.accountId;
    const outgoing=row.controlKind==='suspense_outflow';
    require(outgoing?row.accountType==='asset'&&row.normalSide==='debit':
      row.controlKind==='unidentified_inflow'&&row.accountType==='liability'&&row.normalSide==='credit');
    const identity=parseFinanceAccountIdentity({code:row.code,accountType:row.accountType,normalSide:row.normalSide,
      controlKind:row.controlKind,reportRole:row.reportRole});
    let priorLine='',net=0n;
    const lines=row.lines.map(line=>{
      require(exact(line,['lineId','eventId','effectiveOn','debitCents','creditCents'])&&customerUuid(line.lineId)
        &&!lineIds.has(line.lineId)&&customerUuid(line.eventId)&&customerDate(line.effectiveOn)&&line.effectiveOn<=throughOn
        &&customerVersion(line.debitCents,true)&&customerVersion(line.creditCents,true)&&(line.debitCents==='0')!==(line.creditCents==='0'));
      const key=line.effectiveOn+line.lineId;
      require(key>priorLine);
      priorLine=key;
      lineIds.add(line.lineId);
      net+=BigInt(line.debitCents)-BigInt(line.creditCents);
      return Object.freeze({lineId:line.lineId,eventId:line.eventId,effectiveOn:line.effectiveOn,
        debitCents:line.debitCents,creditCents:line.creditCents});
    });
    require(net===BigInt(row.netDebitCents));
    // Legacy statements retain the original conservative rule, even when
    // amounts happen to offset. Typed statements tie each direction to its
    // open items, after the database has replayed every source decision.
    if(resolved){
      require(net===(totals.get(row.accountId)??0n)&&(outgoing?net>=0n:net<=0n));
      totals.delete(row.accountId);
    }
    return Object.freeze({accountId:row.accountId,...identity,name:row.name,active:row.active,version:row.version,
      netDebitCents:row.netDebitCents,lines:Object.freeze(lines),needsReview:resolved?net!==0n:lines.length>0});
  });
  require(lineIds.size<=2000&&totals.size===0);
  return Object.freeze({profile:resolved?typed:legacy,businessId,periodId,generation,state,startsOn,throughOn,timeZone,
    sourceSha256:value.sourceSha256,rows:Object.freeze(rows),needsReview:rows.some(row=>row.needsReview),
    knownSuspenseAccountsRead:true as const,typedResolutionSupported:resolved,...(resolved?{openItems:items}:{}),
    completeExceptionInventory:false as const,lockAuthorized:false as const,lockPerformed:false as const});
}

type Inventory=ReturnType<typeof parsePeriodCloseSuspenseInventoryWire>;
export function checkClosingSuspense(inventory:Inventory|null,report:unknown){
  const incoming=!!report&&typeof report==='object'&&'schemaVersion' in report&&report.schemaVersion===16;
  require(incoming===(inventory?.typedResolutionSupported===true));
  if(!incoming)return;
  require('suspense' in report&&exact(report.suspense,[
    'unresolvedInflowCount','unresolvedInflowCents','unresolvedOutflowCount','unresolvedOutflowCents',
  ])&&inventory?.openItems);
  for(const kind of ['inflow','outflow'] as const){
    const items=inventory.openItems.filter(row=>row.kind===kind);
    const prefix=kind==='inflow'?'unresolvedInflow':'unresolvedOutflow';
    require(report.suspense[prefix+'Count']===String(items.length)&&
      report.suspense[prefix+'Cents']===items.reduce((sum,r)=>sum+BigInt(r.remainingCents),0n).toString());
  }
}
