import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ownerWorkspace167BusinessSourceInventory} from '../../src/bookkeeping/owner-workspace167-source-columns.ts';

// Reconstruct the existing business verifier's declared projection from the
// independent instance capture, preserving UTC microseconds and exact strings.
export function businessProjectionFromInstance170(data,businessId){
 function instant(value){if(value===null)return null;const m=/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?\+00$/.exec(value);assert(m,'UTC snapshot timestamp required');return m[1]+'T'+m[2]+'.'+(m[3]??'').padEnd(6,'0')+'Z';}
 const sources=ownerWorkspace167BusinessSourceInventory.map(descriptor=>{
  const source=data.sources.find(row=>row.source===descriptor.source);assert(source);assert(descriptor.columns.every(column=>source.columns.includes(column)));
  const rows=source.rows.filter(row=>row[descriptor.source==='crest.businesses'?'id':'business_id']===businessId).map(row=>Object.fromEntries(descriptor.columns.map(column=>[column,source.types[column]==='timestamp with time zone'?instant(row[column]):row[column]])));
  return {...source,columns:descriptor.columns,types:Object.fromEntries(descriptor.columns.map(column=>[column,source.types[column]])),rows};
 });
 return {schemaVersion:1,profile:'crest.current-business-rows.v25',businessId,snapshotToken:createHash('sha256').update(JSON.stringify([data.snapshotId,businessId])).digest('hex'),observedAt:instant(data.snapshotAt),sources,recordCount:sources.reduce((n,s)=>n+s.rows.length,0),completePortableExport:false,completeBackup:false};
}
