import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import {Unzip,UnzipInflate} from 'fflate';
import type {UnzipFile} from 'fflate';
import {openRecoveryReleaseFile,recoveryReleaseFileLimit} from './recovery-release-files.ts';
import {readRecoveryReleaseManifest} from './recovery-release-distribution.ts';

export class ReleaseCandidateZipError extends Error{constructor(){super('RELEASE_CANDIDATE_ZIP_REVIEW_REQUIRED');this.name='ReleaseCandidateZipError';}}
function require(value:unknown):asserts value{if(!value)throw new ReleaseCandidateZipError();}
type Entry={name:string;flags:number;method:number;crc:number;compressed:number;size:number;offset:number;count:number;actualCrc:number;hash:ReturnType<typeof createHash>;digest?:string;finished:boolean};
const required=['build-manifest.json','crest-os-image.tar','crest-os-source.tar'];
const safeName=(name:string)=>/^[A-Za-z0-9][A-Za-z0-9_.\-/]{0,255}$/.test(name)&&name.split('/').every((part,index,all)=>part!=='.'&&part!=='..'&&(part!==''||index===all.length-1));
const maximum=(name:string)=>name.endsWith('/')?0:name==='build-manifest.json'?1048576:['crest-os-image.tar','crest-os-source.tar'].includes(name)?recoveryReleaseFileLimit:16777216;

// Authenticate the complete ZIP first; then stream every member through its
// central-directory CRC and size, retaining only the small build manifest.
// ZIP64/multidisk/encrypted archives need separate qualification and are refused.
export async function inspectReleaseCandidateZip(path:string,expected:Readonly<{byteSize:number;sha256:string}>,signal:AbortSignal){
 let owned:Awaited<ReturnType<typeof openRecoveryReleaseFile>>|undefined;const decoders=new Set<UnzipFile>();
 try{
  const file=await openRecoveryReleaseFile(path);owned=file;
  require(Number.isSafeInteger(expected.byteSize)&&expected.byteSize===file.byteSize&&/^[a-f0-9]{64}$/.test(expected.sha256)&&file.byteSize>=22);signal.throwIfAborted();
  const zipHash=createHash('sha256');let read=0;for await(const bytes of file.stream(signal)){read+=bytes.length;require(read<=file.byteSize);zipHash.update(bytes);}require(read===file.byteSize&&zipHash.digest('hex')===expected.sha256);await file.verifyUnchanged();
  const tailSize=Math.min(file.byteSize,65557),tail=await file.readRange(file.byteSize-tailSize,tailSize,signal);let end=-1;
  for(let i=tail.length-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){end=i;break;}
  require(end>=0&&tail.readUInt16LE(end+4)===0&&tail.readUInt16LE(end+6)===0);
  const count=tail.readUInt16LE(end+10),cdSize=tail.readUInt32LE(end+12),cdOffset=tail.readUInt32LE(end+16),endOffset=file.byteSize-tailSize+end;
  require(count>0&&count<=128&&tail.readUInt16LE(end+8)===count&&cdSize>0&&cdSize<=1048576&&cdOffset+cdSize===endOffset);
  const directory=await file.readRange(cdOffset,cdSize,signal),entries=new Map<string,Entry>();let position=0;
  for(let i=0;i<count;i++){
   require(position+46<=directory.length&&directory.readUInt32LE(position)===0x02014b50);
   const flags=directory.readUInt16LE(position+8),method=directory.readUInt16LE(position+10),crc=directory.readUInt32LE(position+16),compressed=directory.readUInt32LE(position+20),size=directory.readUInt32LE(position+24),nameLength=directory.readUInt16LE(position+28),extra=directory.readUInt16LE(position+30),comment=directory.readUInt16LE(position+32),offset=directory.readUInt32LE(position+42);
   require(nameLength>0&&nameLength<=256&&position+46+nameLength+extra+comment<=directory.length&&directory.readUInt16LE(position+34)===0&&(flags&~0x080e)===0&&[0,8].includes(method)&&compressed!==0xffffffff&&size!==0xffffffff&&offset<cdOffset&&((directory.readUInt32LE(position+38)>>>16)&0xf000)!==0xa000);
   const nameBytes=directory.subarray(position+46,position+46+nameLength),name=nameBytes.toString('utf8');require(Buffer.from(name).equals(nameBytes)&&safeName(name)&&!entries.has(name)&&size<=maximum(name)&&(!name.endsWith('/')||size===0)&&(!name.endsWith('.tar')||required.includes(name))&&(method!==0||compressed===size));
   entries.set(name,{name,flags,method,crc,compressed,size,offset,count:0,actualCrc:0,hash:createHash('sha256'),finished:false});position+=46+nameLength+extra+comment;
  }
  require(position===directory.length&&required.every(name=>entries.has(name)));
  let priorEnd=0;
  for(const entry of [...entries.values()].sort((a,b)=>a.offset-b.offset)){
   require(entry.offset>=priorEnd);const local=await file.readRange(entry.offset,30,signal);require(local.readUInt32LE(0)===0x04034b50&&local.readUInt16LE(6)===entry.flags&&local.readUInt16LE(8)===entry.method);
   const names=local.readUInt16LE(26),extra=local.readUInt16LE(28);require(names>0&&names<=256);
   const name=await file.readRange(entry.offset+30,names,signal);require(name.equals(Buffer.from(entry.name)));
   const dataOffset=entry.offset+30+names+extra;require(dataOffset+entry.compressed<=cdOffset);
   if(!(entry.flags&8))require(local.readUInt32LE(14)===entry.crc&&local.readUInt32LE(18)===entry.compressed&&local.readUInt32LE(22)===entry.size);
   priorEnd=dataOffset+entry.compressed;
  }
  const manifestChunks:Buffer[]=[],seen=new Set<string>();
  const unzip=new Unzip(member=>{
   const entry=entries.get(member.name);require(entry&&!seen.has(member.name)&&member.compression===entry.method&&(member.size===undefined||member.size===entry.compressed)&&(member.originalSize===undefined||member.originalSize===entry.size));seen.add(member.name);decoders.add(member);
   member.ondata=(error,bytes,final)=>{require(!error&&!entry.finished);signal.throwIfAborted();entry.count+=bytes.byteLength;require(entry.count<=entry.size);entry.actualCrc=crc32(bytes,entry.actualCrc);entry.hash.update(bytes);if(entry.name==='build-manifest.json')manifestChunks.push(Buffer.from(bytes));if(final){require(entry.count===entry.size&&entry.actualCrc===entry.crc);entry.finished=true;entry.digest=entry.hash.digest('hex');}};
   member.start();
  });unzip.register(UnzipInflate);
  for(let offset=0;offset<file.byteSize;offset+=65536){signal.throwIfAborted();const bytes=await file.readRange(offset,Math.min(65536,file.byteSize-offset),signal);unzip.push(bytes,false);}unzip.push(new Uint8Array(),true);
  require(seen.size===entries.size&&[...entries.values()].every(entry=>entry.finished));await file.verifyUnchanged();signal.throwIfAborted();
  const manifestBytes=Buffer.concat(manifestChunks),text=manifestBytes.toString('utf8');require(Buffer.from(text).equals(manifestBytes));const manifest=readRecoveryReleaseManifest(JSON.parse(text));
  const source=entries.get('crest-os-source.tar')!,image=entries.get('crest-os-image.tar')!;
  require(source.size===manifest.sourceArchive.byteSize&&source.digest===manifest.sourceArchive.sha256&&image.size===manifest.imageArchive.byteSize&&image.digest===manifest.imageArchive.sha256);
  return Object.freeze({zipSha256:expected.sha256,byteSize:file.byteSize,manifestBytes,manifestSha256:createHash('sha256').update(manifestBytes).digest('hex'),manifest,files:Object.freeze([...entries.values()].map(entry=>Object.freeze({name:entry.name,byteSize:entry.size,sha256:entry.digest!,crc32:entry.actualCrc}))),ciAuthorshipVerified:false as const,installationAuthorized:false as const});
 }catch{throw new ReleaseCandidateZipError();}
 finally{for(const decoder of decoders)decoder.terminate();await owned?.close();}
}
