import {expect,it} from 'vitest';
import {verifyUnclassifiedEventClosure} from '../../src/bookkeeping/unclassified-event-closure.ts';
import type {CurrentBusinessRows} from '../../src/security/current-business-source.ts';

const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1);
function fixture():CurrentBusinessRows{
 const names=['crest.financial_events','crest.journal_entries','crest.journal_lines','crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.capital_recognition_events'];
 const data=new Map(names.map(name=>[name,[] as Record<string,string|null>[]]));
 for(const [index,template]of ['P33','P34','P25','P32'].entries()){
  const event=id(index+10),entry=id(index+20),root=id(index+30);
  data.get(names[0]!)!.push({id:event,business_id:business,template,unclassified_money_item_id:template==='P33'?root:null});
  data.get(names[1]!)!.push({id:entry,business_id:business,event_id:event});
  for(let n=0;n<2;n++)data.get(names[2]!)!.push({id:id(index*2+n+50),business_id:business,entry_id:entry});
  data.get(template==='P33'?names[3]!:template==='P34'?names[4]!:names[5]!)!.push({id:root,business_id:business,event_id:event});
 }
 const sources=names.map(source=>{const rows=data.get(source)!,columns=Object.keys(rows[0]!);return {source,columns,types:Object.fromEntries(columns.map(column=>[column,'text'])),primaryKey:['id'],rows};});
 return {schemaVersion:1,profile:'crest.unclassified-business-candidate.v1',businessId:business,snapshotToken:'a'.repeat(64),observedAt:'2026-12-04T12:00:00.000000Z',sources,recordCount:sources.reduce((sum,source)=>sum+source.rows.length,0),completePortableExport:false,completeBackup:false};
}
function mutate(capture:CurrentBusinessRows,name:string){return capture.sources.find(source=>source.source===name)!.rows as Record<string,string|null>[];}
it('requires one typed root and one two-line journal entry for every new event',()=>{
 const proof=verifyUnclassifiedEventClosure(fixture());expect(proof).toMatchObject({originalEvents:1,resolutionEvents:1,recognitionEvents:2,events:4,lines:8,sourceAuthorityVerified:false,completeBackup:false});
});
it.each(['missing-root','orphan-root','wrong-template','duplicate-root-event','wrong-root-pointer','missing-entry','duplicate-entry','missing-line','extra-line','orphan-line','duplicate-event','other-business'] as const)('refuses %s independently of a balanced set of amounts',kind=>{
 const value=fixture(),events=mutate(value,'crest.financial_events'),entries=mutate(value,'crest.journal_entries'),lines=mutate(value,'crest.journal_lines'),items=mutate(value,'crest.unclassified_money_items'),resolutions=mutate(value,'crest.unclassified_outflow_resolutions');
 if(kind==='missing-root')items.pop();
 if(kind==='orphan-root')items[0]!.event_id=id(999);
 if(kind==='wrong-template')events[1]!.template='P01';
 if(kind==='duplicate-root-event')resolutions[0]!.event_id=items[0]!.event_id!;
 if(kind==='wrong-root-pointer')events[0]!.unclassified_money_item_id=id(999);
 if(kind==='missing-entry')entries.shift();
 if(kind==='duplicate-entry')entries.push({...entries[0]!,id:id(999)});
 if(kind==='missing-line')lines.shift();
 if(kind==='extra-line')lines.push({...lines[0]!,id:id(999)});
 if(kind==='orphan-line')lines[0]!.entry_id=id(999);
 if(kind==='duplicate-event')events.push({...events[0]!});
 if(kind==='other-business')events[0]!.business_id=id(999);
 expect(()=>verifyUnclassifiedEventClosure(value)).toThrow('UNCLASSIFIED_EVENT_CLOSURE_REQUIRED');
});
