import {customerUuid} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';

function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_EVENT_CLOSURE_REQUIRED');}

// Detailed family interpreters validate amounts and dimensions. This independent
// closure proves that no new event, typed root, entry or posting line is omitted.
export function verifyUnclassifiedEventClosure(capture:CurrentBusinessRows){
 require(capture.profile==='crest.unclassified-business-candidate.v1'&&customerUuid(capture.businessId));
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 const rows=(name:string)=>{const source=sources.get(name);require(source);return source.rows;};
 type Row=CurrentBusinessRows['sources'][number]['rows'][number];
 function index(name:string){const map=new Map<string,Row>();for(const row of rows(name)){require(customerUuid(row.id)&&row.business_id===capture.businessId&&!map.has(row.id));map.set(row.id,row);}return map;}
 const events=index('crest.financial_events'),entries=index('crest.journal_entries'),lines=index('crest.journal_lines'),roots=new Set<string>(),entryCounts=new Map<string,number>(),entryByEvent=new Map<string,string>(),lineCounts=new Map<string,number>();
 let originalEvents=0,resolutionEvents=0,recognitionEvents=0;
 for(const [name,templates]of [['crest.unclassified_money_items',['P33']],['crest.unclassified_outflow_resolutions',['P34']],['crest.capital_recognition_events',['P25','P32']]] as const){
  for(const root of index(name).values()){
   require(customerUuid(root.event_id)&&!roots.has(root.event_id));const event=events.get(root.event_id);require(event&&templates.some(template=>template===event.template));
   if(name==='crest.unclassified_money_items'){require(event.unclassified_money_item_id===root.id);originalEvents++;}
   else{require(event.unclassified_money_item_id===null);if(name==='crest.unclassified_outflow_resolutions')resolutionEvents++;else recognitionEvents++;}
   roots.add(root.event_id);
  }
 }
 for(const event of events.values())if(['P33','P34','P25','P32'].includes(event.template??''))require(roots.has(event.id!));
 for(const entry of entries.values()){
  require(customerUuid(entry.event_id)&&events.has(entry.event_id));entryCounts.set(entry.event_id,(entryCounts.get(entry.event_id)??0)+1);entryByEvent.set(entry.event_id,entry.id!);
 }
 for(const line of lines.values()){
  require(customerUuid(line.entry_id)&&entries.has(line.entry_id));lineCounts.set(line.entry_id,(lineCounts.get(line.entry_id)??0)+1);
 }
 let postingLines=0;
 for(const eventId of roots){require(entryCounts.get(eventId)===1);const entry=entryByEvent.get(eventId);require(entry&&lineCounts.get(entry)===2);postingLines+=2;}
 return Object.freeze({originalEvents,resolutionEvents,recognitionEvents,events:roots.size,lines:postingLines,sourceAuthorityVerified:false as const,completeBackup:false as const});
}
