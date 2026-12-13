import 'server-only';
import {constants} from 'node:fs';
import type {Stats} from 'node:fs';
import {lstat,open,realpath,mkdtemp,mkdir,readdir} from 'node:fs/promises';
import {isAbsolute,resolve,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import {parseClosingExportRoot,parseClosingExportVolume,verifyClosingBaseLayout} from './period-closing-export-manifest.ts';
type Volume=Readonly<{manifest:string;files:Readonly<Record<string,Uint8Array>>}>;
type Scope=Readonly<{businessId:string;appReleaseId:string}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}
const sha=(s:Uint8Array|string)=>createHash('sha256').update(s).digest('hex');
const timestamp=()=>new Date().toISOString().replace('Z','000Z');
const stamp=(s:Stats)=>[s.dev,s.ino,s.size,s.mode,s.uid,s.mtimeMs,s.ctimeMs].join(':');
const privateOwner=(s:Stats)=>s.uid===process.getuid!()&&(s.mode&0o077)===0;
function check(signal:AbortSignal){require(process.platform==='linux'&&!signal.aborted);}
async function directory(path:string,identity?:string){require(isAbsolute(path)&&resolve(path)===path&&await realpath(path)===path);const s=await lstat(path);require(s.isDirectory()&&!s.isSymbolicLink()&&privateOwner(s));const id=s.dev+':'+s.ino;require(identity===undefined||identity===id);return id;}
async function sync(path:string){const handle=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{await handle.sync();}finally{await handle.close();}}
async function names(path:string,expected:readonly string[]){const found=(await readdir(path)).sort(),wanted=[...expected].sort();require(found.length===wanted.length&&found.every((name,i)=>name===wanted[i]));}
async function readStable(path:string,maximum:number,signal:AbortSignal,expected?:Readonly<{bytes:number;sha256:string}>,retain=false,logicalDigest?:ReturnType<typeof createHash>){
 check(signal);const before=await lstat(path);require(before.isFile()&&!before.isSymbolicLink()&&before.nlink===1&&privateOwner(before)&&before.size>0&&before.size<=maximum&&(!expected||before.size===expected.bytes));
 const handle=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW),chunks:Buffer[]=[],digest=createHash('sha256');
 try{require(stamp(await handle.stat())===stamp(before));const buffer=Buffer.alloc(65536);let at=0;while(at<before.size){check(signal);const read=await handle.read(buffer,0,Math.min(buffer.length,before.size-at),at);require(read.bytesRead>0);digest.update(buffer.subarray(0,read.bytesRead));logicalDigest?.update(buffer.subarray(0,read.bytesRead));if(retain)chunks.push(Buffer.from(buffer.subarray(0,read.bytesRead)));at+=read.bytesRead;}require((await handle.read(buffer,0,1,at)).bytesRead===0&&stamp(await handle.stat())===stamp(before)&&stamp(await lstat(path))===stamp(before));const hash=digest.digest('hex');require(!expected||hash===expected.sha256);check(signal);return{hash,stamp:stamp(before),bytes:retain?Buffer.concat(chunks,before.size):null};}finally{await handle.close();}
}
async function text(path:string,maximum:number,signal:AbortSignal,hash?:string){const read=await readStable(path,maximum,signal,undefined,true),value=read.bytes!.toString('utf8');require(Buffer.from(value).equals(read.bytes!)&&(!hash||hash===read.hash));return{...read,text:value};}
async function writeExact(path:string,bytes:Uint8Array,signal:AbortSignal){check(signal);const handle=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}await readStable(path,bytes.byteLength,signal,{bytes:bytes.byteLength,sha256:sha(bytes)});}
function scopeMatches(scope:Scope,a:ReturnType<typeof parseClosingExportVolume>|ReturnType<typeof parseClosingExportRoot>){require(scope.businessId===a.businessId&&scope.appReleaseId===a.appReleaseId);}
async function verifyVolumes(path:string,root:ReturnType<typeof parseClosingExportRoot>,signal:AbortSignal){
 const volumes=new Map<string,ReturnType<typeof parseClosingExportVolume>>(),directories=new Map<string,string>(),closingIds=new Set<string>();const logicalDigests=new Map<string,ReturnType<typeof createHash>>();let fileCount=0;
 for(const entry of root.volumes){check(signal);const target=join(path,entry.name),id=await directory(target),manifest=await text(join(target,'manifest.json'),1048576,signal,entry.manifestSha256),v=parseClosingExportVolume(manifest.text,entry.name);scopeMatches(root,v);require(v.snapshotToken===root.snapshotToken&&v.observedAt===root.observedAt&&(entry.name!=='base'||v.recordCount===root.baseRecordCount));if(v.closingId){require(!closingIds.has(v.closingId));closingIds.add(v.closingId);}await names(target,['manifest.json',...v.files.map(f=>f.name)]);for(const file of v.files){let logicalDigest:ReturnType<typeof createHash>|undefined;if(v.basePart){require(file.sourceName);logicalDigest=logicalDigests.get(file.sourceName);if(!logicalDigest){logicalDigest=createHash('sha256');logicalDigests.set(file.sourceName,logicalDigest);}}await readStable(join(target,file.name),67108864,signal,file,false,logicalDigest);fileCount++;}await directory(target,id);await names(target,['manifest.json',...v.files.map(f=>f.name)]);volumes.set(entry.name,v);directories.set(entry.name,id);}
 const index=verifyClosingBaseLayout(root,[...volumes.values()]);if(index)for(const file of index.files)require(logicalDigests.get(file.name)?.digest('hex')===file.sha256);
 require(closingIds.size===root.closingRecordCount);return{volumes,directories,fileCount};
}
// Private Linux spool only. No overwrite, directory takeover, automatic retry,
// public download, production admission or deletion of an interrupted attempt.
export async function createPrivateClosingExport(parent:string,scope:Scope,signal:AbortSignal){
 try{
  check(signal);require(exact(scope,['businessId','appReleaseId'])&&customerUuid(scope.businessId)&&/^[a-f0-9]{40}$/.test(scope.appReleaseId));const bound=Object.freeze({...scope});const parentId=await directory(parent),path=await mkdtemp(join(parent,'closing-export-')),id=await directory(path);await directory(parent,parentId);await sync(parent);
  const stageId=randomUUID(),header={schemaVersion:1,profile:'crest.period-closing-private-export-stage.v1',stageId,...bound,startedAt:timestamp(),completeBackup:false};await writeExact(join(path,'staging.json'),Buffer.from(JSON.stringify(header)+'\n'),signal);await sync(path);
  const written:{name:string;manifestSha256:string}[]=[];let busy=false,failed=false,finished=false,baseParts=0,closingParts=0;
  return Object.freeze({forOperator:()=>Object.freeze({directory:path,stageId,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_EXPORT_FILES_PRIVATE');},
   async writeVolume(name:string,volume:Volume){
    require(!busy&&!failed&&!finished);busy=true;
    try{check(signal);await directory(path,id);const manifest=volume.manifest,parsed=parseClosingExportVolume(manifest,name);if(parsed.basePart)require(closingParts===0&&parsed.basePart.ordinal===baseParts+1);else if(name==='base')require(written.length===0);else require(written.length>0&&name==='period-close-'+String(closingParts+1).padStart(8,'0'));scopeMatches(bound,parsed);require(exact(volume.files,parsed.files.map(f=>f.name)));const target=join(path,name);await mkdir(target,{mode:0o700});await directory(target);await sync(path);
     for(const file of parsed.files){const bytes=volume.files[file.name];require(bytes instanceof Uint8Array&&bytes.byteLength===file.bytes);const sealed=Buffer.from(bytes);require(sha(sealed)===file.sha256);await writeExact(join(target,file.name),sealed,signal);}
     await writeExact(join(target,'manifest.json'),Buffer.from(manifest),signal);await sync(target);await directory(path,id);written.push({name,manifestSha256:sha(manifest)});if(name==='base'||parsed.basePart)baseParts++;else closingParts++;
    }catch{failed=true;throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}finally{busy=false;}
   },
   // Invoke only AFTER successful completion of the database snapshot transaction.
   async finishCommittedSnapshot(manifest:string){
    require(!busy&&!failed&&!finished);busy=true;
    try{check(signal);await directory(path,id);const root=parseClosingExportRoot(manifest);scopeMatches(bound,root);require(root.volumes.length===written.length&&root.volumes.every((v,i)=>v.name===written[i]!.name&&v.manifestSha256===written[i]!.manifestSha256));await names(path,['staging.json',...written.map(v=>v.name)]);await verifyVolumes(path,root,signal);
     await writeExact(join(path,'manifest.json'),Buffer.from(manifest),signal);await sync(path);const marker={schemaVersion:1,profile:'crest.period-closing-private-export-complete.v1',stageId,manifestSha256:sha(manifest),volumeCount:written.length,verifiedAt:timestamp(),normalRecoveryAdmission:false,completeBackup:false};await writeExact(join(path,'complete.json'),Buffer.from(JSON.stringify(marker)+'\n'),signal);await sync(path);await directory(path,id);finished=true;return Object.freeze({directory:path,manifestSha256:marker.manifestSha256,volumeCount:written.length,completeBackup:false as const,normalRecoveryAdmission:false as const});
    }catch{failed=true;throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}finally{busy=false;}
   }
  });
 }catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}
}
function parseControls(headerText:string,rootText:string,markerText:string){
 const header=parseRecoveryJson(headerText,4096),marker=parseRecoveryJson(markerText,4096);
  require(exact(header,['schemaVersion','profile','stageId','businessId','appReleaseId','startedAt','completeBackup'])&&header.schemaVersion===1&&header.profile==='crest.period-closing-private-export-stage.v1'&&customerUuid(header.stageId)&&customerUuid(header.businessId)&&typeof header.appReleaseId==='string'&&/^[a-f0-9]{40}$/.test(header.appReleaseId)&&customerInstant(header.startedAt)&&header.completeBackup===false);
  require(exact(marker,['schemaVersion','profile','stageId','manifestSha256','volumeCount','verifiedAt','normalRecoveryAdmission','completeBackup'])&&marker.schemaVersion===1&&marker.profile==='crest.period-closing-private-export-complete.v1'&&marker.stageId===header.stageId&&typeof marker.manifestSha256==='string'&&/^[a-f0-9]{64}$/.test(marker.manifestSha256)&&customerInstant(marker.verifiedAt)&&marker.normalRecoveryAdmission===false&&marker.completeBackup===false);
  require(sha(rootText)===marker.manifestSha256);const root=parseClosingExportRoot(rootText);scopeMatches({businessId:header.businessId,appReleaseId:header.appReleaseId},root);require(marker.volumeCount===root.volumes.length);
 return{root,header,marker};
}
// Restore exact authenticated controls into a new private directory. Preserve
// the original source marker; do not manufacture a new database COMMIT claim.
export async function restorePrivateClosingExport(parent:string,controls:Readonly<Record<string,Uint8Array>>,volumes:AsyncIterable<Volume&Readonly<{name:string}>>,signal:AbortSignal){
 try{
  check(signal);require(exact(controls,['staging.json','manifest.json','complete.json']));const sealed=Object.fromEntries(Object.entries(controls).map(([name,bytes])=>{require(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=(name==='manifest.json'?33554432:4096));const value=Buffer.from(bytes);require(Buffer.from(value.toString('utf8')).equals(value));return[name,value];}));
  const {root}=parseControls(sealed['staging.json']!.toString(),sealed['manifest.json']!.toString(),sealed['complete.json']!.toString()),parentId=await directory(parent),path=await mkdtemp(join(parent,'recovered-closing-export-')),id=await directory(path);await directory(parent,parentId);await sync(parent);
  await writeExact(join(path,'staging.json'),sealed['staging.json']!,signal);await writeExact(join(path,'manifest.json'),sealed['manifest.json']!,signal);let ordinal=0;
  for await(const volume of volumes){
   check(signal);await directory(path,id);const expected=root.volumes[ordinal++];require(expected&&volume.name===expected.name&&sha(volume.manifest)===expected.manifestSha256);const parsed=parseClosingExportVolume(volume.manifest,volume.name);scopeMatches(root,parsed);require(parsed.snapshotToken===root.snapshotToken&&parsed.observedAt===root.observedAt&&exact(volume.files,parsed.files.map(f=>f.name)));const target=join(path,volume.name);await mkdir(target,{mode:0o700});await directory(target);await sync(path);
   for(const file of parsed.files){const bytes=volume.files[file.name];require(bytes instanceof Uint8Array&&bytes.byteLength===file.bytes);const value=Buffer.from(bytes);require(sha(value)===file.sha256);await writeExact(join(target,file.name),value,signal);}
   await writeExact(join(target,'manifest.json'),Buffer.from(volume.manifest),signal);await sync(target);
  }
  require(ordinal===root.volumes.length);await directory(path,id);await names(path,['staging.json','manifest.json',...root.volumes.map(v=>v.name)]);await verifyVolumes(path,root,signal);await directory(parent,parentId);
  await writeExact(join(path,'complete.json'),sealed['complete.json']!,signal);await sync(path);await directory(path,id);return await readPrivateClosingExport(path,signal);
 }catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}
}
export async function readPrivateClosingExport(path:string,signal:AbortSignal){
 try{
  check(signal);const id=await directory(path),headerRead=await text(join(path,'staging.json'),4096,signal),markerRead=await text(join(path,'complete.json'),4096,signal),rootRead=await text(join(path,'manifest.json'),33554432,signal);
  const {root}=parseControls(headerRead.text,rootRead.text,markerRead.text);
  const expected=['staging.json','manifest.json','complete.json',...root.volumes.map(v=>v.name)];await names(path,expected);const verified=await verifyVolumes(path,root,signal);await names(path,expected);await directory(path,id);
  async function pinned(){check(signal);await directory(path,id);require(stamp(await lstat(join(path,'staging.json')))===headerRead.stamp&&stamp(await lstat(join(path,'complete.json')))===markerRead.stamp&&stamp(await lstat(join(path,'manifest.json')))===rootRead.stamp);await names(path,expected);}
  async function readVolumeFile(volume:string,name:string){try{await pinned();const v=verified.volumes.get(volume),file=v?.files.find(f=>f.name===name);require(file);const target=join(path,volume),expectedNames=['manifest.json',...v!.files.map(f=>f.name)];await directory(target,verified.directories.get(volume));await names(target,expectedNames);const read=await readStable(join(target,name),67108864,signal,file,true);await directory(target,verified.directories.get(volume));await names(target,expectedNames);await pinned();return read.bytes!;}catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}}
  await pinned();return Object.freeze({forOperator:()=>Object.freeze({directory:path,manifest:rootRead.text,volumeCount:root.volumes.length,fileCount:verified.fileCount,completeBackup:false as const,normalRecoveryAdmission:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_EXPORT_FILES_PRIVATE');},readVolumeFile,
  async readControlFiles(){await pinned();return Object.freeze({'staging.json':Buffer.from(headerRead.text),'manifest.json':Buffer.from(rootRead.text),'complete.json':Buffer.from(markerRead.text)});},
  async readVolumeManifest(volume:string){try{await pinned();const entry=root.volumes.find(v=>v.name===volume);require(entry);const target=join(path,volume);await directory(target,verified.directories.get(volume));const result=await text(join(target,'manifest.json'),1048576,signal,entry.manifestSha256);await directory(target,verified.directories.get(volume));await pinned();return Buffer.from(result.text);}catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}},
  async readBaseFile(name:string){try{
   const base=verified.volumes.get('base')!;if(!base.basePart)return await readVolumeFile('base',name);
   const file=base.basePart.index.files.find(f=>f.name===name);require(file);const chunks:Buffer[]=[];
   for(const entry of root.volumes.slice(0,root.baseVolumeCount))for(const part of verified.volumes.get(entry.name)!.files)if(part.sourceName===name)chunks.push(await readVolumeFile(entry.name,part.name));
   const bytes=Buffer.concat(chunks,file.bytes);require(bytes.byteLength===file.bytes&&sha(bytes)===file.sha256);return bytes;
  }catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}}});
 }catch{throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}
}
