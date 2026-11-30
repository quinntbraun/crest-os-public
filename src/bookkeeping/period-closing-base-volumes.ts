import 'server-only';
import {createHash} from 'node:crypto';
import {parseClosingBaseFileIndex,parseClosingExportVolume} from '../tooling/period-closing-export-manifest.ts';

type Bundle=Readonly<{manifest:string;files:Readonly<Record<string,Uint8Array>>}>;
const sha=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
// Split bytes, not domain graphs or text characters. Reassembling a logical
// file restores its original bytes, including UTF-8 and SQL transaction order.
export function* formatClosingBaseVolumes(bundle:Bundle){
 const index=parseClosingBaseFileIndex(bundle.manifest),groups:{name:string;sourceName:string;offset:number;bytes:Uint8Array}[][]=[];
 let group:typeof groups[number]=[],size=0;
 for(const file of index.files){
  const value=bundle.files[file.name];
  if(!value||value.byteLength!==file.bytes||sha(value)!==file.sha256)throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');
  for(let offset=0;offset<value.byteLength;offset+=16777216){
   const bytes=value.subarray(offset,Math.min(offset+16777216,value.byteLength));
   if(size+bytes.byteLength>66060288){groups.push(group);group=[];size=0;}
   group.push({name:offset===0&&bytes.byteLength===value.byteLength?file.name:file.name+'.part-'+String(offset).padStart(9,'0'),sourceName:file.name,offset,bytes});size+=bytes.byteLength;
  }
 }
 if(Object.keys(bundle.files).length!==index.files.length)throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');
 if(group.length)groups.push(group);
 for(const [i,entries] of groups.entries()){
  const name=i===0?'base':'base-'+String(i+1).padStart(8,'0'),manifest=JSON.stringify({schemaVersion:1,profile:'crest.period-closing-base-files.v1',ordinal:i+1,partCount:groups.length,baseManifest:bundle.manifest,files:entries.map(f=>({name:f.name,sourceName:f.sourceName,offset:f.offset,bytes:f.bytes.byteLength,sha256:sha(f.bytes)}))})+'\n';
  parseClosingExportVolume(manifest,name);
  yield Object.freeze({name,manifest,files:Object.freeze(Object.fromEntries(entries.map(f=>[f.name,f.bytes])))});
 }
}
