import 'server-only';
import {constants} from 'node:fs';
import type {Stats} from 'node:fs';
import {lstat,open,realpath,readdir} from 'node:fs/promises';
import {resolve,isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
import {parseEncryptedClosingDelivery} from './period-closing-export-delivery-manifest.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_DELIVERY_REQUIRED');}
const stamp=(s:Stats)=>[s.dev,s.ino,s.size,s.mode,s.uid,s.mtimeMs,s.ctimeMs].join(':');
const privateOwner=(s:Stats)=>s.uid===process.getuid!()&&(s.mode&0o077)===0;
async function directory(path:string,id?:string){require(isAbsolute(path)&&resolve(path)===path&&await realpath(path)===path);const s=await lstat(path),identity=s.dev+':'+s.ino;require(s.isDirectory()&&!s.isSymbolicLink()&&privateOwner(s)&&(!id||id===identity));return identity;}
async function read(path:string,maximum:number,signal:AbortSignal,expected?:Readonly<{byteSize:number;sha256:string}>,retain=false){
 signal.throwIfAborted();const before=await lstat(path);require(before.isFile()&&!before.isSymbolicLink()&&before.nlink===1&&privateOwner(before)&&before.size>0&&before.size<=maximum&&(!expected||before.size===expected.byteSize));
 const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW),hash=createHash('sha256'),chunks:Buffer[]=[];
 try{
  require(stamp(await file.stat())===stamp(before));const buffer=Buffer.alloc(65536);let at=0;
  while(at<before.size){signal.throwIfAborted();const result=await file.read(buffer,0,Math.min(buffer.length,before.size-at),at);require(result.bytesRead>0);const chunk=buffer.subarray(0,result.bytesRead);hash.update(chunk);if(retain)chunks.push(Buffer.from(chunk));at+=result.bytesRead;}
  require((await file.read(buffer,0,1,at)).bytesRead===0&&stamp(await file.stat())===stamp(before)&&stamp(await lstat(path))===stamp(before));const sha256=hash.digest('hex');require(!expected||expected.sha256===sha256);signal.throwIfAborted();return Object.freeze({sha256,stamp:stamp(before),bytes:retain?Buffer.concat(chunks,before.size):null});
 }finally{await file.close();}
}
// Requires the fingerprint retained when the delivery was produced. Included
// manifest hashes alone cannot establish custody or authenticate plaintext.
export async function readEncryptedClosingExport(path:string,completionSha256:string,signal:AbortSignal){
 try{
  require(process.platform==='linux'&&typeof completionSha256==='string'&&/^[a-f0-9]{64}$/.test(completionSha256));signal.throwIfAborted();const id=await directory(path),control=await read(join(path,'complete.json'),33554432,signal,undefined,true);require(control.sha256===completionSha256);
  const text=control.bytes!.toString('utf8');require(Buffer.from(text).equals(control.bytes!));const manifest=parseEncryptedClosingDelivery(text),files=new Map(manifest.ciphertexts.map(f=>[f.file,f])),expected=['complete.json',...files.keys()].sort();
  const directoryStamp=stamp(await lstat(path)),names=(await readdir(path)).sort();require(names.length===expected.length&&names.every((name,i)=>name===expected[i]));
  // Completed directories never change. Pin their metadata instead of scanning
  // the full membership list once per file in a large delivery.
  async function pinned(){signal.throwIfAborted();await directory(path,id);require(stamp(await lstat(path))===directoryStamp&&stamp(await lstat(join(path,'complete.json')))===control.stamp);}
  await pinned();for(const file of files.values()){await read(join(path,file.file),135266304,signal,file);await pinned();}await pinned();
  return Object.freeze({forOperator:()=>Object.freeze({directory:path,completionSha256,encryptedVolumeCount:manifest.encryptedVolumeCount,ciphertextIntegrityVerified:true as const,plaintextAuthenticated:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const}),forDecryption:()=>manifest,toJSON():never{throw Error('PERIOD_CLOSING_DELIVERY_PRIVATE');},async readCiphertext(name:string){try{await pinned();const file=files.get(name);require(file);const result=await read(join(path,name),135266304,signal,file,true);await pinned();return result.bytes!;}catch{throw Error('PERIOD_CLOSING_DELIVERY_REQUIRED');}}});
 }catch{throw Error('PERIOD_CLOSING_DELIVERY_REQUIRED');}
}
