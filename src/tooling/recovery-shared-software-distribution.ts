import {constants} from 'node:fs';
import {lstat,open,rename,unlink} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import type {KeyObject} from 'node:crypto';
import type {S3Client} from '@aws-sdk/client-s3';
import {readPrivateToolText} from './private-tool-files.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import type {createRecoveryReleaseDistribution} from './recovery-release-distribution.ts';
import {createRecoverySharedSoftwareProtection} from './recovery-shared-software-protection.ts';
import {parseRecoverySharedSoftware,recoverySharedSoftwareReference,recoverySharedSoftwareScope,signRecoverySharedSoftware,RecoverySharedSoftwareError} from './recovery-shared-software-reference.ts';
import type {SharedSoftwareReference} from './recovery-shared-software-reference.ts';

type Legacy=ReturnType<typeof createRecoveryReleaseDistribution>;
type Input=Parameters<Legacy>[0];
export type RecoverySoftwareDistributionPorts=Parameters<Legacy>[1]&Readonly<{assertLease:()=>Promise<void>}>;
export type RecoverySoftwareDistribution=(input:Input,ports:RecoverySoftwareDistributionPorts,signal:AbortSignal)=>Promise<Awaited<ReturnType<Legacy>>|Readonly<{forRecoveryTools:()=>SharedSoftwareReference;toJSON:()=>never}>>;
type Configuration=Readonly<{businessId:string;referenceDirectoryId:string;registryDirectory:string;privateKey:KeyObject;publicKey:KeyObject;client:S3Client;bucket:string}>;
function require(value:unknown):asserts value{if(!value)throw new RecoverySharedSoftwareError();}
async function privateDirectory(path:string){require(isAbsolute(path));const stat=await lstat(path);require(stat.isDirectory()&&!stat.isSymbolicLink()&&(process.platform!=='linux'||(stat.uid===process.getuid!()&&(stat.mode&0o077)===0)));}
async function syncDirectory(path:string){if(process.platform!=='linux')return;const file=await open(path,'r');try{await file.sync();}finally{await file.close();}}

// The existing transaction-held business lease serializes this owned registry.
// A missing entry permits a fresh copy; invalid/uncertain entries never do.
export function createRecoverySharedSoftwareDistribution(legacy:Legacy,configuration:Configuration):RecoverySoftwareDistribution{
 const config=Object.freeze({...configuration}),protection=createRecoverySharedSoftwareProtection(config.client,config.bucket);let busy=false;
 return async(input,ports,signal)=>{
  let temporary:string|undefined,entered=false;
  try{
   require(!busy&&typeof ports.assertLease==='function'&&input.fileWorker);busy=true;entered=true;signal.throwIfAborted();
   // Snapshot before the first await. A caller cannot change the signed scope
   // while a lease, registry read or provider observation is in flight.
   input=Object.freeze({...input,manifest:parseRecoveryJson(JSON.stringify(input.manifest),1048576),fileWorker:Object.freeze({...input.fileWorker,manifest:parseRecoveryJson(JSON.stringify(input.fileWorker.manifest),1048576)})});
   const workerFiles=input.fileWorker;require(workerFiles);
   await ports.assertLease();await privateDirectory(config.registryDirectory);
   const scope=recoverySharedSoftwareScope({businessId:config.businessId,referenceDirectoryId:config.referenceDirectoryId,recipient:input.recipient,buildManifest:input.manifest,workerManifest:workerFiles.manifest},config.publicKey),state=ports.attempt.view();
   require(!state.reviewRequired&&state.header.businessId===scope.businessId&&state.header.appReleaseId===scope.release.appReleaseId&&state.header.migrationRegistrySha256===scope.release.migrationRegistrySha256&&state.header.sourceSchemaVersion===scope.release.sourceSchemaVersion);
   const target=join(config.registryDirectory,'software-'+scope.softwareId+'.json');let source:string|null=null;
   try{source=await readPrivateToolText(target,1048576,signal);}catch(error){if(!(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT'))throw error;}
   const previous=source===null?null:parseRecoverySharedSoftware(source,scope,config.publicKey),until=Date.parse(input.retainUntil);
   require(Number.isFinite(until)&&new Date(until).toISOString()===input.retainUntil&&until>Date.now()&&until<=Date.now()+500*86400000);
   if(previous&&previous.artifacts.every(item=>Date.parse(item.retainUntil)>=until)){
    const record=await protection.verify(previous,scope,config.publicKey,input.retainUntil,signal);await ports.assertLease();signal.throwIfAborted();
    const reference=recoverySharedSoftwareReference(state.header.pointId,record);return Object.freeze({forRecoveryTools:()=>reference,toJSON():never{throw new RecoverySharedSoftwareError();}});
   }
   const before=new Set(state.artifacts.map(item=>item.reservation.artifactId)),retainUntil=new Date(Math.max(until,Date.now()+401*86400000)).toISOString();
   const distribution=(await legacy({...input,retainUntil},ports,signal)).forRecoveryTools();await ports.assertLease();
   const after=ports.attempt.view();require(!after.reviewRequired&&after.header.pointId===state.header.pointId);
   const added=after.artifacts.filter(item=>!before.has(item.reservation.artifactId));require(added.length>=5&&added.every(item=>item.state==='verified'&&item.artifact&&item.reservation.purpose==='application'));
   const record=signRecoverySharedSoftware({scope,originPointId:state.header.pointId,distribution,artifacts:added.map(item=>item.artifact!)},config.privateKey);
   await protection.verify(record,scope,config.publicKey,input.retainUntil,signal);await ports.assertLease();signal.throwIfAborted();
   const text=JSON.stringify(record)+'\n';require(Buffer.byteLength(text)<=1048576);temporary=join(config.registryDirectory,'software-'+scope.softwareId+'-'+randomUUID()+'.tmp');
   const file=await open(temporary,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
   try{await file.writeFile(text);await file.sync();}finally{await file.close();}
   await ports.assertLease();signal.throwIfAborted();
   if(source!==null)require(await readPrivateToolText(target,1048576,signal)===source);else try{await lstat(target);throw new RecoverySharedSoftwareError();}catch(error){if(!(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT'))throw error;}
   await rename(temporary,target);temporary=undefined;await syncDirectory(config.registryDirectory);await ports.assertLease();signal.throwIfAborted();
   const reference=recoverySharedSoftwareReference(state.header.pointId,record);return Object.freeze({forRecoveryTools:()=>reference,toJSON():never{throw new RecoverySharedSoftwareError();}});
  }catch{throw new RecoverySharedSoftwareError();}
  finally{if(temporary)await unlink(temporary).catch(()=>{});if(entered)busy=false;}
 };
}
