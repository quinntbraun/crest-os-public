import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';

function check(value:unknown):asserts value {
  if (!value) throw Error('TRANSFER_PRINCIPAL_HISTORY_REQUIRED');
}

const fields = ['id','businessId','transferId','operationId','eventId','groupSequence','kind','effectiveOn',
  'grossCents','netCents','feeState','feeCents','originalSourceSha256','sourceSha256','moneyEvidence'] as const;

export function identifiedTransferArrival(value:unknown,business:string,transfer:string) {
  check(exact(value,fields) && value.businessId===business && value.transferId===transfer &&
    customerUuid(value.id) && customerUuid(value.operationId) && customerUuid(value.eventId) &&
    customerVersion(value.groupSequence) && customerDate(value.effectiveOn) &&
    isFinanceCents(value.grossCents) && value.grossCents!=='0' &&
    (value.kind==='inflow_arrival' || value.kind==='inflow_release') &&
    value.netCents===null && value.feeState===null && value.feeCents===null && value.moneyEvidence===null &&
    typeof value.sourceSha256==='string' && /^[a-f0-9]{64}$/.test(value.sourceSha256) &&
    (value.kind==='inflow_arrival' ? value.originalSourceSha256===null :
      typeof value.originalSourceSha256==='string' && /^[a-f0-9]{64}$/.test(value.originalSourceSha256)));
  return Object.freeze({
    id:value.id, businessId:business, transferId:transfer, operationId:value.operationId, eventId:value.eventId,
    groupSequence:value.groupSequence, kind:value.kind as 'inflow_arrival'|'inflow_release', effectiveOn:value.effectiveOn,
    grossCents:value.grossCents, netCents:null, feeState:null, feeCents:null, moneyEvidence:null,
    sourceSha256:value.sourceSha256, originalSourceSha256:value.originalSourceSha256 as string|null,
  });
}
type Arrival = ReturnType<typeof identifiedTransferArrival>;

export function identifiedTransferTotals() {
  const open = new Map<string,{on:string,remaining:bigint}>();
  let total=0n;
  return {
    add(entry:Arrival) {
      const cents=BigInt(entry.grossCents);
      if(entry.kind==='inflow_arrival') {
        check(!open.has(entry.sourceSha256));
        open.set(entry.sourceSha256,{on:entry.effectiveOn,remaining:cents});
        total+=cents;
        return cents;
      }
      const parent=open.get(entry.originalSourceSha256!);
      check(parent && parent.on<=entry.effectiveOn && parent.remaining>=cents);
      parent.remaining-=cents;
      total-=cents;
      return -cents;
    },
    get total() {return total;},
  };
}

type Change = {operationId:string;eventId:string;sequence:string;on:string;used:bigint};
type History = {
  grossCents:string;
  legs:readonly {operationId:string;eventId:string;commitSequence:string;actualOn:string;kind:string;grossCents:string}[];
  dispatchCorrections?:readonly {operationId:string;eventId:string;commitSequence:string;effectiveOn:string;cents:string}[];
};

// The deposit has already moved money. Include these noncash changes in the
// chronological capacity checks alongside actual arrivals and dispatch edits.
export function verifyTransferTimeline(history:History,arrivals:readonly Arrival[]) {
  const [dispatch,...legs]=history.legs;
  check(dispatch?.kind==='dispatch');
  const seenOperations=new Set([dispatch.operationId]);
  const seenEvents=new Set([dispatch.eventId]);
  const changes:Change[]=[
    ...legs.map(l=>({...l,sequence:l.commitSequence,on:l.actualOn,used:BigInt(l.grossCents)})),
    ...(history.dispatchCorrections??[]).map(r=>({...r,sequence:r.commitSequence,on:r.effectiveOn,used:BigInt(r.cents)})),
    ...arrivals.map(a=>({...a,sequence:a.groupSequence,on:a.effectiveOn,
      used:BigInt(a.grossCents)*(a.kind==='inflow_release'?-1n:1n)})),
  ];
  let balance=BigInt(history.grossCents),sequence=BigInt(dispatch.commitSequence);
  const days=new Map<string,bigint>();
  for (const change of changes.sort((a,b)=>BigInt(a.sequence)<BigInt(b.sequence)?-1:1)) {
    check(BigInt(change.sequence)>sequence && change.on>=dispatch.actualOn &&
      !seenOperations.has(change.operationId) && !seenEvents.has(change.eventId));
    seenOperations.add(change.operationId);
    seenEvents.add(change.eventId);
    sequence=BigInt(change.sequence);
    balance-=change.used;
    check(balance>=0n);
    days.set(change.on,(days.get(change.on)??0n)+change.used);
  }
  let dated=BigInt(history.grossCents);
  for(const day of [...days.keys()].sort()) {
    dated-=days.get(day)!;
    check(dated>=0n);
  }
}
