import {randomUUID} from 'node:crypto';
import {S3Client,GetObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';

export class ExportStorageConditionError extends Error{
 constructor(){super('EXPORT_STORAGE_CONDITION_REVIEW_REQUIRED');this.name='ExportStorageConditionError';}
}
function require(value:unknown):asserts value{if(!value)throw new ExportStorageConditionError();}

// Operator rehearsal only. A broken provider may overwrite the probe, so never
// allow this check to address an application bucket or existing object name.
export async function verifyExportStorageCondition(client:S3Client,bucket:string,external:AbortSignal){
 try{
  require(client instanceof S3Client&&/^crest-storage-probe-[a-z0-9](?:[a-z0-9-]{0,39}[a-z0-9])?$/.test(bucket));
  external.throwIfAborted();require(await client.config.maxAttempts()===1);
  const signal=AbortSignal.any([external,AbortSignal.timeout(20000)]),id=randomUUID(),key='conditional-write/'+id+'.txt';
  const original=Buffer.from('Crest fictional storage protocol probe '+id,'utf8');
  const put=(body:Buffer)=>client.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:body,ContentLength:body.length,ContentType:'text/plain',CacheControl:'no-store',IfNoneMatch:'*'}),{abortSignal:signal});
  async function readOriginal(){
   signal.throwIfAborted();const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:key}),{abortSignal:signal});
   try{
    require(object.ContentLength===original.length&&object.Body&&Symbol.asyncIterator in object.Body);
    let size=0;const chunks:Buffer[]=[];
    for await(const chunk of object.Body as AsyncIterable<Uint8Array>){signal.throwIfAborted();require(chunk instanceof Uint8Array);size+=chunk.length;require(size<=original.length);chunks.push(Buffer.from(chunk));}
    signal.throwIfAborted();require(size===original.length&&Buffer.concat(chunks).equals(original));
   }finally{if(object.Body&&'destroy' in object.Body&&typeof object.Body.destroy==='function')object.Body.destroy();}
  }
  await put(original);await readOriginal();
  let refused=false;
  try{await put(Buffer.from('This fictional replacement must be refused','utf8'));}
  catch(error){require(error!==null&&typeof error==='object'&&'$metadata' in error&&(error.$metadata as {httpStatusCode?:number})?.httpStatusCode===412);refused=true;}
  require(refused);await readOriginal();
  return Object.freeze({profile:'crest.export-storage-condition-probe.v1' as const,bucket,key,checkedAt:new Date().toISOString(),conditionalOverwriteRefused:true as const,originalBytesPreserved:true as const,customerDataUsed:false as const,credentialsScopeVerified:false as const,quotaBehaviorVerified:false as const,productionReady:false as const});
 }catch{throw new ExportStorageConditionError();}
}
