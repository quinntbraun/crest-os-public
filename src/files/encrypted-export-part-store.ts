import 'server-only';
import {createHash} from 'node:crypto';
import {createExportPartCodec,parseExportPartBinding,exportPartObjectKey,maximumExportPartBytes} from '../security/export-part-crypto.ts';
import type {ExportPartBinding,EncryptedExportPart} from '../security/export-part-crypto.ts';
import {ExportObjectError,parseExportPartIntent} from './export-part-intent.ts';
import type {ExportPartIntent} from './export-part-intent.ts';
export type EncryptedExportTransport=Readonly<{
 verifyRetryPolicy(signal:AbortSignal):Promise<void>;
 write(intent:ExportPartIntent,binding:ExportPartBinding,ciphertext:Uint8Array,signal:AbortSignal):Promise<void>;
 read(intent:ExportPartIntent,binding:ExportPartBinding,signal:AbortSignal):Promise<Uint8Array>;
}>;
function require(value:unknown):asserts value{if(!value)throw new ExportObjectError();}
const check=(signal:AbortSignal)=>require(!signal.aborted),digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
// Shared existing opaque-intent/encryption engine. Transport selection does not
// grant owner/business authority, a current queue lease, Ready or retry rights.
export async function createEncryptedExportPartStoreFromTransport(transport:EncryptedExportTransport,activeKeyId:string,keys:ReadonlyArray<Readonly<{id:string;key:Uint8Array}>>,timeoutMs=60000){
 const codec=await createExportPartCodec(activeKeyId,keys);
 return createEncryptedExportPartStoreWithCodec(transport,codec,timeoutMs);
}
export function createEncryptedExportPartStoreWithCodec(transport:EncryptedExportTransport,codec:Awaited<ReturnType<typeof createExportPartCodec>>,timeoutMs=60000){
 require(transport&&['verifyRetryPolicy','write','read'].every(key=>typeof transport[key as keyof EncryptedExportTransport]==='function')&&Number.isSafeInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000);
 require(codec&&typeof codec.encrypt==='function'&&typeof codec.decrypt==='function');
 const prepared=new WeakMap<object,{binding:ExportPartBinding;record:EncryptedExportPart;intent:ExportPartIntent;attempted:boolean}>();
 const deadline=(external:AbortSignal)=>AbortSignal.any([external,AbortSignal.timeout(timeoutMs)]);
 async function read(raw:ExportPartIntent,rawBinding:ExportPartBinding,external:AbortSignal){
  let opened:Awaited<ReturnType<typeof codec.decrypt>>|undefined;
  try{
   const binding=parseExportPartBinding(rawBinding),expected=parseExportPartIntent(raw,binding),signal=deadline(external);check(signal);
   await transport.verifyRetryPolicy(signal);check(signal);const ciphertext=await transport.read(expected,binding,signal);check(signal);require(ciphertext instanceof Uint8Array&&ciphertext.byteLength===expected.ciphertextBytes&&digest(ciphertext)===expected.ciphertextSha256);opened=await codec.decrypt({keyId:expected.keyId,ciphertext},binding,signal);
   const value=opened.metadataForServer();require(value.byteSize===expected.plaintextBytes&&value.sha256===expected.plaintextSha256);check(signal);return opened;
  }catch{opened?.dispose();throw new ExportObjectError();}
 }
 return Object.freeze({
  async prepare(source:Uint8Array,rawBinding:ExportPartBinding,external:AbortSignal){
   let bytes:Buffer|undefined;
   try{
    const signal=deadline(external);check(signal);const binding=parseExportPartBinding(rawBinding);
    require(source instanceof Uint8Array&&source.byteLength>=1&&source.byteLength<=maximumExportPartBytes);bytes=Buffer.from(source);
    const plaintextBytes=bytes.length,plaintextSha256=digest(bytes),record=await codec.encrypt(bytes,binding,signal);check(signal);
    const expected:ExportPartIntent=Object.freeze({formatVersion:1,objectKey:exportPartObjectKey(binding),keyId:record.keyId,plaintextBytes,plaintextSha256,ciphertextBytes:record.ciphertext.byteLength,ciphertextSha256:digest(record.ciphertext)});
    const sealed=Object.freeze({intentForServer:()=>expected,toJSON():never{throw new ExportObjectError();}});
    prepared.set(sealed,{binding,record,intent:expected,attempted:false});return sealed;
   }catch{throw new ExportObjectError();}
   finally{bytes?.fill(0);}
  },
  async writeCandidate(sealed:object,external:AbortSignal):Promise<ExportPartIntent>{
   let attempting=false;
   try{
    const candidate=prepared.get(sealed),signal=deadline(external);check(signal);require(candidate&&!candidate.attempted);await transport.verifyRetryPolicy(signal);check(signal);require(!candidate.attempted);
    candidate.attempted=true;attempting=true;
    await transport.write(candidate.intent,candidate.binding,candidate.record.ciphertext,signal);
    attempting=false;check(signal);const opened=await read(candidate.intent,candidate.binding,signal);opened.dispose();check(signal);return candidate.intent;
   }catch(error){
    if(attempting&&error instanceof ExportObjectError&&error.code==='EXPORT_OBJECT_EXISTS')throw error;
    if(attempting&&error&&typeof error==='object'&&'$metadata' in error&&(error.$metadata as {httpStatusCode?:number})?.httpStatusCode===412)throw new ExportObjectError('EXPORT_OBJECT_EXISTS');
    throw new ExportObjectError(attempting?'EXPORT_OBJECT_WRITE_UNCERTAIN':'EXPORT_OBJECT_REVIEW_REQUIRED');
   }
  },
  // Reconcile the ORIGINAL recorded ciphertext intent after an uncertain PUT.
  // Absence/read failure never grants permission to retry or choose new bytes.
  async verifyCandidate(expected:ExportPartIntent,binding:ExportPartBinding,external:AbortSignal):Promise<ExportPartIntent>{
   try{const verified=parseExportPartIntent(expected,parseExportPartBinding(binding)),opened=await read(verified,binding,external);opened.dispose();return verified;}catch{throw new ExportObjectError();}
  },
  readVerified:read
 });
}
