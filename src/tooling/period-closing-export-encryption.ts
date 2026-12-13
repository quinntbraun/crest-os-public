import 'server-only';
import {constants} from 'node:fs';
import {lstat,realpath,mkdtemp,open,unlink,readdir} from 'node:fs/promises';
import {join,resolve,isAbsolute,dirname,basename} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {zipSync} from 'fflate';
import {readPrivateClosingExport} from './period-closing-export-files.ts';
import {parseClosingExportRoot,parseClosingExportVolume} from './period-closing-export-manifest.ts';
import {hashRecoveryReleaseFile} from './recovery-release-files.ts';
import {parseEncryptedClosingDelivery} from './period-closing-export-delivery-manifest.ts';
import type {createRecoveryReleaseFileEncryption} from './recovery-database-capture.ts';

type Encrypt=ReturnType<typeof createRecoveryReleaseFileEncryption>;
type Cipher=Readonly<{file:string;byteSize:number;sha256:string}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_ENCRYPTION_REQUIRED');}
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
async function directory(path:string,id?:string){require(isAbsolute(path)&&resolve(path)===path&&await realpath(path)===path);const stat=await lstat(path),identity=stat.dev+':'+stat.ino;require(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid!()&&(stat.mode&0o077)===0&&(!id||id===identity));return identity;}
async function sync(path:string){const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{await file.sync();}finally{await file.close();}}
async function write(path:string,bytes:Uint8Array,onCreated?:()=>void){const file=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);onCreated?.();try{await file.writeFile(bytes);await file.sync();}finally{await file.close();}}

// Standard ZIP bytes encrypted with pinned age. One bounded source volume per
// archive; business identifiers and original manifests are inside encryption.
// This is portable business export delivery, not an application recovery point.
export async function encryptPrivateClosingExport(input:Readonly<{sourceDirectory:string;outputParent:string;recipient:string}>,encrypt:Encrypt,signal:AbortSignal){
 let pendingPlaintext:string|undefined,created=false;
 try{
  require(process.platform==='linux');const request=Object.freeze({...input});signal.throwIfAborted();
  require(/^age1[a-z0-9]{58}$/.test(request.recipient));const parentId=await directory(request.outputParent),source=await readPrivateClosingExport(request.sourceDirectory,signal),root=parseClosingExportRoot(source.forOperator().manifest);
  const path=await mkdtemp(join(request.outputParent,'encrypted-closing-export-')),id=await directory(path);await directory(request.outputParent,parentId);await sync(request.outputParent);
  async function check(){signal.throwIfAborted();await directory(path,id);await directory(request.outputParent,parentId);}
  async function seal(files:Readonly<Record<string,Uint8Array>>){
   await check();const bytes=zipSync({...files},{level:0,mtime:new Date('2000-01-01T00:00:00Z')});require(bytes.byteLength>0&&bytes.byteLength<=134217728);
   const plaintext=Object.freeze({byteSize:bytes.byteLength,sha256:sha(bytes)});pendingPlaintext=join(path,'plaintext-'+randomUUID()+'.zip');created=false;
   try{
    await write(pendingPlaintext,bytes,()=>{created=true;});await sync(path);require((await hashRecoveryReleaseFile(pendingPlaintext,signal)).sha256===plaintext.sha256);
    const result=(await encrypt({workspace:path,recipient:request.recipient,path:pendingPlaintext,expected:plaintext},signal)).forRecoveryTools();await check();
    require(dirname(result.path)===path&&/^release-[a-f0-9-]{36}\.age$/.test(basename(result.path))&&result.offset===0&&result.plaintext.byteSize===plaintext.byteSize&&result.plaintext.sha256===plaintext.sha256);
    const stat=await lstat(result.path);require(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.uid===process.getuid!()&&(stat.mode&0o077)===0&&stat.size>0&&stat.size<=135266304);
    const actual=await hashRecoveryReleaseFile(result.path,signal);require(actual.byteSize===result.ciphertext.byteSize&&actual.sha256===result.ciphertext.sha256);
    return Object.freeze({plaintext,ciphertext:Object.freeze({file:basename(result.path),...actual})});
   }finally{bytes.fill(0);if(created&&pendingPlaintext)await unlink(pendingPlaintext);pendingPlaintext=undefined;created=false;await sync(path);}
  }
  const volumes:{name:string;plaintext:Readonly<{byteSize:number;sha256:string}>;ciphertext:Cipher}[]=[];
  for(const entry of root.volumes){
   await check();const manifest=await source.readVolumeManifest(entry.name),v=parseClosingExportVolume(manifest.toString('utf8'),entry.name),files:Record<string,Uint8Array>={'manifest.json':manifest};
   try{for(const file of v.files)files[file.name]=await source.readVolumeFile(entry.name,file.name);const sealed=await seal(files);volumes.push(Object.freeze({name:entry.name,...sealed}));}finally{for(const bytes of Object.values(files))bytes.fill(0);}
  }
  const controls=await source.readControlFiles(),index=Buffer.from(JSON.stringify({schemaVersion:1,profile:'crest.encrypted-closing-export-index.v1',volumes,normalRecoveryAdmission:false,completeBackup:false})+'\n');
  let metadata;try{metadata=await seal({...controls,'encrypted-volumes.json':index});}finally{index.fill(0);for(const bytes of Object.values(controls))bytes.fill(0);}
  const ciphertexts=[...volumes.map(v=>v.ciphertext),metadata.ciphertext];require(new Set(ciphertexts.map(v=>v.file)).size===ciphertexts.length);
  await check();const expected=ciphertexts.map(v=>v.file).sort(),found=(await readdir(path)).sort();require(found.length===expected.length&&found.every((name,i)=>name===expected[i]));
  for(const file of ciphertexts){await check();const target=join(path,file.file),stat=await lstat(target);require(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.uid===process.getuid!()&&(stat.mode&0o077)===0);const actual=await hashRecoveryReleaseFile(target,signal);require(actual.byteSize===file.byteSize&&actual.sha256===file.sha256);}
  const completion=Buffer.from(JSON.stringify({schemaVersion:1,profile:'crest.encrypted-closing-export-delivery.v1',metadata,ciphertexts,normalRecoveryAdmission:false,completeBackup:false})+'\n');require(completion.byteLength<=33554432);
  parseEncryptedClosingDelivery(completion.toString('utf8'));
  const finalNames=(await readdir(path)).sort();require(finalNames.length===expected.length&&finalNames.every((name,i)=>name===expected[i]));
  await sync(path);await write(join(path,'complete.json'),completion);await sync(path);await check();
  return Object.freeze({forOperator:()=>Object.freeze({directory:path,encryptedVolumeCount:volumes.length,completionSha256:sha(completion),normalRecoveryAdmission:false as const,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_EXPORT_ENCRYPTION_PRIVATE');}});
 }catch{throw Error('PERIOD_CLOSING_EXPORT_ENCRYPTION_REQUIRED');}
 finally{if(created&&pendingPlaintext)await unlink(pendingPlaintext).catch(()=>{});}
}
