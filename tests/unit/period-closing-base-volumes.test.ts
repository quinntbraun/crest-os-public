import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {captureHeldOwnerCandidateSource,formatHeldClosingBaseSourceFiles,formatHeldOwnerCandidateSource} from '../../src/bookkeeping/held-owner-source';
import {periodClosingBusinessSourceInventory} from '../../src/bookkeeping/period-closing-source-columns';
import {formatClosingBaseVolumes} from '../../src/bookkeeping/period-closing-base-volumes';
import {parseClosingExportRoot,parseClosingExportVolume,verifyClosingBaseLayout} from '../../src/tooling/period-closing-export-manifest';
const sha=(v:string|Uint8Array)=>createHash('sha256').update(v).digest('hex'),businessId='10000000-0000-4000-8000-000000000001';
// A formatter/capture capacity vector, not a fabricated financially ready plan.
async function bundle(large=false){
 const envelope=await captureHeldOwnerCandidateSource('closingBase',businessId,async(_sql,args)=>{
  const source=periodClosingBusinessSourceInventory.find(s=>s.source===args[1])!,row=Object.fromEntries(source.columns.map(c=>[c,c==='id'||c==='business_id'?businessId:null]));
  const rows=source.source==='crest.customers'?[{...row,notes:large?"'".repeat(23*1024*1024):'Synthetic exact export 🚗'}]:[];
  return[{page:{schemaVersion:1,businessId,source:source.source,snapshotToken:'b'.repeat(64),observedAt:'2026-11-29T12:00:00.000000Z',columns:source.columns,types:Object.fromEntries(source.columns.map(c=>[c,'text'])),primaryKey:[source.columns.includes('id')?'id':source.columns[0]!],rows,nextCursor:null}}];
 },()=>{});
 return{envelope,bundle:formatHeldClosingBaseSourceFiles(envelope,'a'.repeat(40))};
}
function root(parts:ReturnType<typeof parseClosingExportVolume>[]){return parseClosingExportRoot(JSON.stringify({schemaVersion:3,profile:'crest.period-closing-source-volumes.v3',baseVolumeCount:parts.length,appReleaseId:'a'.repeat(40),businessId,snapshotToken:'b'.repeat(64),observedAt:'2026-11-29T12:00:00.000000Z',sourceCount:221,recordCount:1,baseRecordCount:1,closingRecordCount:0,volumes:parts.map((_,i)=>({name:i===0?'base':'base-'+String(i+1).padStart(8,'0'),manifestSha256:'c'.repeat(64)})),allDeclaredBusinessRowsCaptured:true,retainedCloseLinksVerified:true,sourceComponentHistoryLinksVerified:true,normalRecoveryAdmission:false,completePortableExport:false,completeBackup:false}));}
it('keeps every logical file and rejects incomplete or overlapping layouts',async()=>{
 const {bundle:b}=await bundle(),volumes=[...formatClosingBaseVolumes(b)],parsed=volumes.map(v=>parseClosingExportVolume(v.manifest,v.name)),r=root(parsed);
 expect(verifyClosingBaseLayout(r,parsed)!.files.length).toBe(226);
 const first=parsed[0]!;
 expect(()=>verifyClosingBaseLayout(r,[{...first,files:first.files.slice(1)}])).toThrow();
 expect(()=>verifyClosingBaseLayout(r,[{...first,files:[first.files[0]!,...first.files]}])).toThrow();
 expect(()=>verifyClosingBaseLayout(r,[{...first,basePart:{...first.basePart!,partCount:2}}])).toThrow();
 const bad=structuredClone(JSON.parse(volumes[0]!.manifest));bad.files[0].name='../escape';expect(()=>parseClosingExportVolume(JSON.stringify(bad),'base')).toThrow();
 expect(()=>parseClosingExportRoot(JSON.stringify({schemaVersion:3}))).toThrow();
});
it('exports a sub32MiB capture whose complete files exceed64MiB, preserving exact SQL and CSV bytes',{timeout:30000},async()=>{
 const {bundle:b,envelope}=await bundle(true);
 expect(envelope.forRecoveryTools().recordCount).toBe(1);
 expect(()=>formatHeldOwnerCandidateSource('closingBase',envelope,'a'.repeat(40))).toThrow();
 expect(Object.values(b.files).reduce((n,v)=>n+v.byteLength,0)).toBeGreaterThan(67108864);
 const volumes=[...formatClosingBaseVolumes(b)],parsed=volumes.map(v=>parseClosingExportVolume(v.manifest,v.name));
 expect(volumes.length).toBeGreaterThan(1);verifyClosingBaseLayout(root(parsed),parsed);
 for(const volume of volumes)expect(Object.values(volume.files).reduce((n,v)=>n+v.byteLength,Buffer.byteLength(volume.manifest))).toBeLessThanOrEqual(67108864);
 for(const [name,bytes] of Object.entries(b.files)){
  const chunks:Uint8Array[]=[];for(const [i,p] of parsed.entries())for(const f of p.files)if(f.sourceName===name)chunks.push(volumes[i]!.files[f.name]!);
  expect(sha(Buffer.concat(chunks))).toBe(sha(bytes));
 }
 const missing=parsed.map((v,i)=>i===parsed.length-1?{...v,files:v.files.slice(0,-1)}:v);expect(()=>verifyClosingBaseLayout(root(parsed),missing)).toThrow();
});
