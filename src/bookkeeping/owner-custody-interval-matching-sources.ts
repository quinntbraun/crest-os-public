import {createHash} from 'node:crypto';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
type Slice=Readonly<{componentKind:string;componentId:string;componentOffsetCents:string;cents:string}>;
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_MATCHING_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
// Reconstruct the projection at the retained finance watermark. This helper is
// used after complete supplied-source integrity validation, never as admission.
export function prepareCustodyIntervalMatchingClaimSources(capture:CurrentBusinessRows){
 const tables=new Map(capture.sources.map(source=>[source.source,source.rows]));
 const rows=(name:string)=>{const value=tables.get('crest.'+name);require(value);return value;};
 const index=(name:string)=>new Map(rows(name).map(row=>[text(row,'id'),row]));
 const events=index('financial_events'),groups=index('atomic_finance_groups'),movements=index('owner_custody_movements'),channels=index('money_channel_versions'),splits=index('owner_funding_splits'),expenses=index('posted_expenses'),fees=index('money_account_fees'),payments=index('payments'),components=index('fee_components'),reversals=index('owner_capital_return_reversals');
 const get=(map:Map<string,Row>,id:string|null|undefined)=>{require(typeof id==='string');const row=map.get(id);require(row);return row;};
 const sequence=(event:Row)=>BigInt(text(get(groups,event.group_id),'commit_sequence'));
 function component(kind:string,id:string,finance:bigint){
  let source:Row,event:Row,channel:Row,signed:string,funding:string|null=null,evidence:string|null,receipt:string|null=null,basis:string|null=null,feeIdentity:unknown;
  if(kind==='custody_movement'){
   source=get(movements,id);event=get(events,source.event_id);channel=get(channels,source.channel_version_id);require(source.flow==='external');signed=((source.direction==='increase'?1n:-1n)*BigInt(text(source,'cents'))).toString();evidence=source.evidence_id??null;
   if(rows('receipt_embedded_fees').some(row=>row.payment_id===event.payment_id)){receipt=event.payment_id??null;basis='net';}
  }else if(kind==='personal_funding'){
   source=get(splits,id);event=get(events,source.event_id);const expense=source.posted_expense_id===null?null:get(expenses,source.posted_expense_id),fee=source.money_account_fee_id===null?null:get(fees,source.money_account_fee_id),parent=expense??fee;require(parent);channel=get(channels,parent.channel_version_id);signed=(-BigInt(text(source,'personal_cents'))).toString();funding=text(source,'personal_kind');evidence=expense?expense.evidence_id??null:fee!.debit_evidence_id??null;
  }else{
   require(kind==='receipt_gross'||kind==='receipt_fee');const fee=kind==='receipt_fee'?get(components,id):null,payment=fee?get(payments,get(events,fee.event_id).payment_id):get(payments,id),candidates=rows('financial_events').filter(row=>row.payment_id===payment.id&&row.template==='P03');require(candidates.length===1);event=candidates[0]!;channel=get(channels,payment.channel_version_id);source=fee??payment;
   const embedded=rows('receipt_embedded_fees').filter(row=>row.payment_id===payment.id),cash=rows('owner_custody_movements').filter(row=>row.event_id===event.id&&row.channel_id===channel.channel_id);require(embedded.length===1&&cash.length<=1);evidence=embedded[0]!.zero_net_evidence_id??cash[0]?.evidence_id??null;receipt=text(payment,'id');basis='gross_fee';signed=(fee?-BigInt(text(fee,'cents')):BigInt(text(payment,'gross_cents'))).toString();if(fee)feeIdentity={namespace:fee.id_namespace,id:fee.external_id};
  }
  require(sequence(event)<=finance&&channel.ownership_scope==='mixed_personal');
  const value={id:source.id,eventId:event.id,channelId:channel.channel_id,ownerId:channel.owner_actor_id,accountId:channel.account_id,effectiveOn:event.effective_on,signedCents:signed,fundingElection:funding,evidenceId:evidence,...(kind==='personal_funding'?{}:{receiptId:receipt,receiptBasis:basis}),...(feeIdentity===undefined?{}:{feeIdentity})};
  return value;
 }
 function corrected(id:string,finance:bigint){
  const movement=get(movements,id),event=get(events,movement.event_id);if(movement.flow!=='external'||event.owner_settlement_id===null)return [];
  const originals=rows('owner_custody_range_movements').filter(row=>row.movement_id===id&&row.kind==='consume').slice().sort((a,b)=>text(a,'id')<text(b,'id')?-1:1);let prefix=0n;
  const cuts:{start:bigint;end:bigint}[]=[];
  for(const original of originals){
   const offset=BigInt(text(original,'offset_cents')),cents=BigInt(text(original,'cents'));
   for(const row of rows('owner_custody_range_movements').filter(row=>row.restoration_of_id===original.id&&row.kind==='restore'&&row.source_return_reversal_id!==null)){
    const reversal=get(reversals,row.source_return_reversal_id),restored=get(events,row.event_id);require(reversal.original_settlement_id===event.owner_settlement_id&&restored.owner_capital_return_reversal_id===reversal.id&&row.lot_id===original.lot_id);if(sequence(restored)>finance)continue;
    const start=prefix+BigInt(text(row,'offset_cents'))-offset,end=start+BigInt(text(row,'cents'));require(start>=prefix&&end>start&&end<=prefix+cents);cuts.push({start,end});
   }
   prefix+=cents;
  }
  if(cuts.length)require(movement.direction==='decrease'&&movement.cause==='capital_return'&&prefix===BigInt(text(movement,'cents')));
  cuts.sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);const merged:{start:bigint;end:bigint}[]=[];
  for(const cut of cuts){const prior=merged.at(-1);require(!prior||prior.end<=cut.start);if(prior?.end===cut.start)prior.end=cut.end;else merged.push({...cut});}return merged;
 }
 return (slice:Slice,finance:bigint,scope:Readonly<{channelId:unknown;ownerId:unknown;accountId:unknown}>)=>{
  const source=component(slice.componentKind,slice.componentId,finance);require(source.channelId===scope.channelId&&source.ownerId===scope.ownerId&&source.accountId===scope.accountId);
  const start=BigInt(slice.componentOffsetCents),end=start+BigInt(slice.cents),capacity=BigInt(source.signedCents);require(start>=0n&&end>start&&end<=(capacity<0n?-capacity:capacity));
  const ranges=(slice.componentKind==='custody_movement'?corrected(slice.componentId,finance):[]).filter(cut=>cut.start<end&&cut.end>start).map(cut=>{const from=cut.start>start?cut.start:start,to=cut.end<end?cut.end:end;return {offsetCents:from.toString(),cents:(to-from).toString()};});
  return {componentKind:slice.componentKind,componentId:slice.componentId,componentOffsetCents:slice.componentOffsetCents,cents:slice.cents,currentSourceSha256:digest(source),affectedCents:ranges.reduce((sum,row)=>sum+BigInt(row.cents),0n).toString(),affectedRanges:ranges};
 };
}
