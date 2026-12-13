import {it,expect} from 'vitest';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns';
import {ownerWorkspace167BusinessSourceInventory} from '../../src/bookkeeping/owner-workspace167-source-columns';
import {retainUnclassifiedSourceContext,unclassifiedSourceContext,unclassifiedSourceRow} from '../../src/bookkeeping/unclassified-source-context';
import type {CurrentBusinessRows} from '../../src/security/current-business-source';
const business='56a92cd9-8ce3-4f7b-bf84-ae2dfd366e4f';
function fixture():CurrentBusinessRows{
 const sources=unclassifiedBusinessSourceInventory.map(descriptor=>({...descriptor,types:Object.fromEntries(descriptor.columns.map(column=>[column,'text'])),primaryKey:[descriptor.columns[0]!],rows:[] as Record<string,string|null>[]}));
 const events=sources.find(source=>source.source==='crest.financial_events')!;
 for(const [index,template]of ['P03','P33','P34'].entries())events.rows.push({...Object.fromEntries(events.columns.map(column=>[column,null])),id:'56a92cd9-8ce3-4f7b-bf84-'+String(index).padStart(12,'0'),business_id:business,template});
 return {schemaVersion:1,profile:'crest.unclassified-business-candidate.v1',businessId:business,snapshotToken:'a'.repeat(64),observedAt:'2026-12-04T18:00:00.000000Z',sources,recordCount:3,completePortableExport:false,completeBackup:false};
}
it('retains all successor sources and every financial row through the existing legacy column view',()=>{
 const input=fixture(),view=retainUnclassifiedSourceContext(input,ownerWorkspace167BusinessSourceInventory),full=unclassifiedSourceContext(view)!;
 expect(full.sources).toHaveLength(unclassifiedBusinessSourceInventory.length);expect(view.sources).toHaveLength(ownerWorkspace167BusinessSourceInventory.length);
 expect(view.sources.find(source=>source.source==='crest.financial_events')!.rows.map(row=>row.template)).toEqual(['P03','P33','P34']);
 expect(full.recordCount).toBe(3);expect(Object.isFrozen(full.sources)).toBe(true);expect(Object.isFrozen(full.sources[0]!.primaryKey)).toBe(true);
 const original=input.sources.find(source=>source.source==='crest.financial_events')!.rows[0] as Record<string,string|null>;original.template='Changed';expect(full.sources.find(source=>source.source==='crest.financial_events')!.rows[0]!.template).toBe('P03');
});
it('carries exact original fields through nested source spreads and refuses altered row values',()=>{
 const view=retainUnclassifiedSourceContext(fixture(),ownerWorkspace167BusinessSourceInventory),nested={...view,sources:view.sources.map(source=>({...source,rows:source.rows.map(row=>({...row}))}))};
 const event=nested.sources.find(source=>source.source==='crest.financial_events')!.rows[0]!;
 expect(unclassifiedSourceRow(nested,'crest.financial_events',event)!.source.columns).toContain('unclassified_money_item_id');
 expect(()=>unclassifiedSourceRow(nested,'crest.financial_events',{...event,template:'P99'})).toThrow('UNCLASSIFIED_SOURCE_CONTEXT_REQUIRED');
 expect(()=>unclassifiedSourceRow(nested,'crest.financial_events',{...event,id:'missing'})).toThrow();
});
it.each(['missingSource','wrongColumns','wrongCount','wrongBusiness','badUnicode'])('refuses structurally invalid full capture %s',kind=>{
 const input=structuredClone(fixture()) as unknown as {sources:{source:string;columns:string[];rows:Record<string,string|null>[]}[];recordCount:number};
 if(kind==='missingSource')input.sources.pop();if(kind==='wrongColumns')input.sources[0]!.columns.pop();if(kind==='wrongCount')input.recordCount++;
 const row=input.sources.find(source=>source.source==='crest.financial_events')!.rows[0]!;if(kind==='wrongBusiness')row.business_id='other';if(kind==='badUnicode')row.template='\uD800';
 expect(()=>retainUnclassifiedSourceContext(input as unknown as CurrentBusinessRows,ownerWorkspace167BusinessSourceInventory)).toThrow('UNCLASSIFIED_SOURCE_CONTEXT_REQUIRED');
});
it('refuses mixed contexts and business scopes, and cannot infer a context from plain JSON',()=>{
 const first=retainUnclassifiedSourceContext(fixture(),ownerWorkspace167BusinessSourceInventory),second=retainUnclassifiedSourceContext(fixture(),ownerWorkspace167BusinessSourceInventory);
 expect(()=>unclassifiedSourceContext({...first,sources:[first.sources[0]!,second.sources[1]!]})).toThrow();
 expect(()=>unclassifiedSourceContext({...first,businessId:'650d32aa-34e4-4b79-a746-c009d0753099'})).toThrow();
 expect(unclassifiedSourceContext(JSON.parse(JSON.stringify(first)) as CurrentBusinessRows)).toBeUndefined();
});
