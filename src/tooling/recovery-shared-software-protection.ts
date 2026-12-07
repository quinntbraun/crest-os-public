// A signed receipt records the original full SHA-256 read. Reuse rechecks that
// exact immutable version's availability and lock, without downloading it again.
import {GetObjectRetentionCommand,HeadObjectCommand,S3Client} from '@aws-sdk/client-s3';
import type {KeyObject} from 'node:crypto';
import {readRecoverySharedSoftware,RecoverySharedSoftwareError} from './recovery-shared-software-reference.ts';
import type {SharedSoftwareScope} from './recovery-shared-software-reference.ts';

export function createRecoverySharedSoftwareProtection(client:S3Client,bucket:string){
 if(!(client instanceof S3Client)||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))throw new RecoverySharedSoftwareError();
 return Object.freeze({async verify(value:unknown,scope:SharedSoftwareScope,key:KeyObject,retainUntil:string,external:AbortSignal){
  try{
   const record=readRecoverySharedSoftware(value,scope,key),until=Date.parse(retainUntil),signal=AbortSignal.any([external,AbortSignal.timeout(300000)]);
   if(!Number.isFinite(until)||new Date(until).toISOString()!==retainUntil||until<=Date.now()||until>Date.now()+500*86400000||await client.config.maxAttempts()!==1)throw new RecoverySharedSoftwareError();
   signal.throwIfAborted();
   for(const item of record.artifacts){
    if(Date.parse(item.retainUntil)<until)throw new RecoverySharedSoftwareError();
    const request={Bucket:bucket,Key:item.key,VersionId:item.versionId};signal.throwIfAborted();
    const head=await client.send(new HeadObjectCommand(request),{abortSignal:signal});
    if(head.VersionId!==item.versionId||head.ContentLength!==item.byteSize||head.ContentType!=='application/octet-stream'||head.DeleteMarker===true)throw new RecoverySharedSoftwareError();
    const lock=await client.send(new GetObjectRetentionCommand(request),{abortSignal:signal});
    if(lock.Retention?.Mode!=='COMPLIANCE'||!(lock.Retention.RetainUntilDate instanceof Date)||lock.Retention.RetainUntilDate.getTime()<Math.max(until,Date.parse(item.retainUntil)))throw new RecoverySharedSoftwareError();
   }
   signal.throwIfAborted();return record;
  }catch{throw new RecoverySharedSoftwareError();}
 }});
}
