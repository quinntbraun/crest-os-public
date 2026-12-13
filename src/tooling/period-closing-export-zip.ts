import {unzipSync} from 'fflate';
import {createHash} from 'node:crypto';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_ZIP_REQUIRED');}
type Bound=Readonly<{maximum:number;bytes?:number;sha256?:string}>;
// Delivery v1 uses stored ZIP entries. Validate the central-directory sizes,
// names and complete membership before allocating any accepted entry's bytes.
export function readClosingExportZip(bytes:Uint8Array,bounds:Readonly<Record<string,Bound>>|null){
 require(bytes.byteLength>0&&bytes.byteLength<=134217728);const seen=new Set<string>();let total=0;
 const result=unzipSync(bytes,{filter:file=>{
  // 226 logical base files, up to three additional nonfinal16MiB fragments
  // within the63MiB payload group, plus its physical volume manifest.
  require(/^[a-z][a-z0-9_.-]{0,180}$/.test(file.name)&&!file.name.includes('..')&&!seen.has(file.name)&&seen.size<230&&file.compression===0&&Number.isSafeInteger(file.originalSize)&&file.originalSize>0&&file.size===file.originalSize);
  seen.add(file.name);total+=file.originalSize;require(total<=(bounds?134217728:67108864));
  if(bounds){const bound=bounds[file.name];require(Object.hasOwn(bounds,file.name)&&bound&&file.originalSize<=bound.maximum&&(bound.bytes===undefined||bound.bytes===file.originalSize));return true;}
  if(file.name==='manifest.json'){require(file.originalSize<=1048576);return true;}return false;
 }});
 if(bounds){require(seen.size===Object.keys(bounds).length);for(const [name,bound] of Object.entries(bounds)){const value=result[name];require(value&&value.byteLength<=bound.maximum&&(bound.bytes===undefined||value.byteLength===bound.bytes)&&(bound.sha256===undefined||createHash('sha256').update(value).digest('hex')===bound.sha256));}}
 else require(seen.has('manifest.json')&&Object.keys(result).length===1);
 return result;
}
