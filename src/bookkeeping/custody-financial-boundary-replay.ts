import {createHash} from 'node:crypto';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb,feeSourceSqlRow} from './fee-source-hashes.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(v:unknown):asserts v{if(!v)throw Error('CUSTODY_INTERVAL_SNAPSHOT_SOURCE_REQUIRED');}
function text(r:Row,k:string){const v=r[k];require(typeof v==='string');return v;}
const digest=(v:unknown)=>createHash('sha256').update(feeSourceJsonb(v)).digest('hex'),compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
// Exact shared financial arithmetic for saved and fresh custody snapshots.
export function prepareCustodyFinancialBoundaryReplay(capture:Pick<CurrentBusinessRows,'sources'>){
 const sources=new Map(capture.sources.map(s=>[s.source,s]));const source=(name:string)=>{const s=sources.get(name);require(s);return s;},rows=(name:string)=>source(name).rows;
 const index=(name:string)=>new Map(rows(name).map(r=>[text(r,'id'),r])),events=index('crest.financial_events'),groups=index('crest.atomic_finance_groups'),entries=index('crest.journal_entries'),movements=index('crest.owner_custody_movements');
 const get=(map:Map<string,Row>,id:string|null|undefined)=>{require(typeof id==='string');const r=map.get(id);require(r);return r;},event=(id:string|null|undefined)=>get(events,id),sequence=(e:Row)=>BigInt(text(get(groups,e.group_id),'commit_sequence'));
 function typed(name:string,row:Row){const original=source(name),columns=original.columns.filter(k=>original.types[k]!=='jsonb'),scalar={columns,types:Object.fromEntries(columns.map(k=>[k,original.types[k]!]))},value=feeSourceSqlRow(scalar,Object.fromEntries(columns.map(k=>[k,row[k]!])));for(const k of original.columns)if(original.types[k]==='jsonb')value[k]=row[k]===null?null:parseRecoveryJson(text(row,k));return value;}
 function boundary(on:string,finance:bigint,channel:string,account:string){
   const retained=(e:Row)=>sequence(e)<=finance;
   const selected=rows('crest.owner_custody_movements').filter(row=>row.channel_id===channel&&retained(event(row.event_id))).map(row=>({row,event:event(row.event_id),id:text(row,'id')}));
   const booked=selected.filter(item=>item.row.account_id===account&&text(item.event,'effective_on')<=on),book=booked.reduce((sum,item)=>sum+(item.row.direction==='increase'?1n:-1n)*BigInt(text(item.row,'cents')),0n);
   let remaining=0n,rangeCount=0;const lots=rows('crest.owner_custody_lots').filter(row=>{const origin=get(movements,row.movement_id),e=event(origin.event_id);return origin.channel_id===channel&&origin.account_id===account&&retained(e)&&text(e,'effective_on')<=on;}).slice().sort((a,b)=>compare(text(a,'id'),text(b,'id'))).map(row=>{
    const ranges=rows('crest.owner_custody_range_movements').filter(r=>r.lot_id===row.id&&retained(event(r.event_id))&&text(event(r.event_id),'effective_on')<=on).map(r=>({row:r,event:event(r.event_id),id:text(r,'id')})).sort((a,b)=>compare(text(a.event,'effective_on'),text(b.event,'effective_on'))||(sequence(a.event)<sequence(b.event)?-1:sequence(a.event)>sequence(b.event)?1:0)||(BigInt(text(a.event,'event_sequence'))<BigInt(text(b.event,'event_sequence'))?-1:BigInt(text(a.event,'event_sequence'))>BigInt(text(b.event,'event_sequence'))?1:0)||compare(a.id,b.id));
    const available=BigInt(text(row,'cents'))+ranges.reduce((sum,r)=>sum+(r.row.kind==='restore'?1n:-1n)*BigInt(text(r.row,'cents')),0n);require(available>=0n&&available<=BigInt(text(row,'cents')));remaining+=available;rangeCount+=ranges.length;
    return {lotId:row.id,movementId:row.movement_id,originalCents:row.cents,effectiveOn:event(get(movements,row.movement_id).event_id).effective_on,remainingCents:available.toString(),ranges:ranges.map(r=>({...typed('crest.owner_custody_range_movements',r.row),effectiveOn:r.event.effective_on}))};
   });
   let control=0n;const journal=rows('crest.journal_lines').filter(row=>{const e=event(get(entries,row.entry_id).event_id);return row.account_id===account&&retained(e)&&text(e,'effective_on')<=on;}).map(row=>({row,event:event(get(entries,row.entry_id).event_id),id:text(row,'id')})).sort((a,b)=>compare(text(a.event,'effective_on'),text(b.event,'effective_on'))||(sequence(a.event)<sequence(b.event)?-1:sequence(a.event)>sequence(b.event)?1:0)||(BigInt(text(a.event,'event_sequence'))<BigInt(text(b.event,'event_sequence'))?-1:BigInt(text(a.event,'event_sequence'))>BigInt(text(b.event,'event_sequence'))?1:0)||compare(a.id,b.id)).map(({row,event:e})=>{control+=BigInt(text(row,'debit_cents'))-BigInt(text(row,'credit_cents'));return {id:row.id,entryId:row.entry_id,eventId:e.id,effectiveOn:e.effective_on,debitCents:row.debit_cents,creditCents:row.credit_cents,custodyMovementId:row.custody_movement_id};});
   return {on,bookCents:book.toString(),remainingLotCents:remaining.toString(),controlBalanceCents:control.toString(),lotCount:lots.length,rangeCount,lotSourceSha256:digest(lots),journalSourceSha256:digest(journal),lotsAndControlTie:book>=0n&&book===remaining&&book===control,currentRangeHistoryVerified:true};
  }
 return boundary;
}
