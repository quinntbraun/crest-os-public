import 'server-only';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {S3Client,GetObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';
import {maximumEncryptedExportPartBytes} from '../security/export-part-crypto.ts';
import {ExportObjectError} from './export-part-intent.ts';
import type {ExportPartIntent} from './export-part-intent.ts';
import {createEncryptedExportPartStoreFromTransport} from './encrypted-export-part-store.ts';
export {ExportObjectError,parseExportPartIntent} from './export-part-intent.ts';
export type {ExportPartIntent} from './export-part-intent.ts';
function require(value:unknown):asserts value{if(!value)throw new ExportObjectError();}
function bucketName(value:string){require(typeof value==='string'&&/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(value));}
const check=(signal:AbortSignal)=>require(!signal.aborted);
// Existing S3 API and byte/stream guards remain; only the crypto/intent engine is shared.
export async function createEncryptedExportPartStore(client:S3Client,bucket:string,activeKeyId:string,keys:ReadonlyArray<Readonly<{id:string;key:Uint8Array}>>,timeoutMs=60000){
 bucketName(bucket);require(client instanceof S3Client&&Number.isSafeInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000);
 async function noRetries(signal:AbortSignal){
  let aborted:()=>void=()=>{};
  const interruption=new Promise<never>((_,reject)=>{aborted=()=>reject(new ExportObjectError());signal.addEventListener('abort',aborted,{once:true});});
  try{check(signal);require(await Promise.race([client.config.maxAttempts(),interruption])===1);check(signal);}
  finally{signal.removeEventListener('abort',aborted);}
 }
 async function encryptedRead(expected:ExportPartIntent,signal:AbortSignal):Promise<Uint8Array>{
  let body:Readable|undefined;const abort=()=>body?.destroy(new ExportObjectError());
  try{
   check(signal);
   const response=await client.send(new GetObjectCommand({Bucket:bucket,Key:expected.objectKey}),{abortSignal:signal});
   require(response.Body instanceof Readable);body=response.Body;signal.addEventListener('abort',abort,{once:true});check(signal);
   require(response.ContentLength===expected.ciphertextBytes&&response.ContentType==='application/jose+json');
   const chunks:Buffer[]=[],sha=createHash('sha256');let size=0;
   for await(const chunk of body){check(signal);require(chunk instanceof Uint8Array);size+=chunk.byteLength;require(size<=expected.ciphertextBytes&&size<=maximumEncryptedExportPartBytes);sha.update(chunk);chunks.push(Buffer.from(chunk));}
   check(signal);require(size===expected.ciphertextBytes&&sha.digest('hex')===expected.ciphertextSha256);return Buffer.concat(chunks,size);
  }finally{signal.removeEventListener('abort',abort);body?.destroy();}
 }
 return createEncryptedExportPartStoreFromTransport({verifyRetryPolicy:noRetries,read:(intent,_binding,signal)=>encryptedRead(intent,signal),write:async(intent,_binding,ciphertext,signal)=>{
  await client.send(new PutObjectCommand({Bucket:bucket,Key:intent.objectKey,Body:ciphertext,ContentLength:intent.ciphertextBytes,ContentType:'application/jose+json',CacheControl:'no-store',ContentDisposition:'attachment',IfNoneMatch:'*'}),{abortSignal:signal});
 }},activeKeyId,keys,timeoutMs);
}
// Production composition has one fixed verified HTTPS provider endpoint and
// explicit credentials; the SDK seam above is for trusted server/tests only.
export async function createR2EncryptedExportPartStore(config:{accountId:string;bucket:string;accessKeyId:string;secretAccessKey:string;activeKeyId:string;keys:ReadonlyArray<Readonly<{id:string;key:Uint8Array}>>}){
 require(typeof config.accountId==='string'&&/^[a-f0-9]{32}$/.test(config.accountId)&&[config.accessKeyId,config.secretAccessKey].every(v=>typeof v==='string'&&v.length>=16&&v.length<=512&&!Array.from(v).some(c=>c.charCodeAt(0)<=32||c.charCodeAt(0)===127||/\s/.test(c))));bucketName(config.bucket);
 const client=new S3Client({region:'auto',endpoint:`https://${config.accountId}.r2.cloudflarestorage.com`,credentials:{accessKeyId:config.accessKeyId,secretAccessKey:config.secretAccessKey},forcePathStyle:true,maxAttempts:1,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',requestHandler:{connectionTimeout:5000,requestTimeout:60000,throwOnRequestTimeout:true}});
 try{return Object.freeze({store:await createEncryptedExportPartStore(client,config.bucket,config.activeKeyId,config.keys),close:()=>client.destroy()});}
 catch(error){client.destroy();throw error;}
}
