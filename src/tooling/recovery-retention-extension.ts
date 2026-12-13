// Occasional retention-administrator tooling; never composed into web or backup
// writers. This does not authorize shared references or certify a recovery point.
import {GetObjectRetentionCommand,PutObjectRetentionCommand,S3Client} from '@aws-sdk/client-s3';
import {createRecoveryVault} from './recovery-vault.ts';
import type {RecoveryVaultArtifact} from './recovery-vault.ts';

export class RecoveryRetentionExtensionError extends Error{
 readonly code:'RECOVERY_RETENTION_INPUT_REQUIRED'|'RECOVERY_RETENTION_VERIFY_FAILED'|'RECOVERY_RETENTION_WRITE_UNCERTAIN';
 constructor(code:RecoveryRetentionExtensionError['code']){super(code);this.name='RecoveryRetentionExtensionError';this.code=code;}
}
function require(value:unknown):asserts value{if(!value)throw new RecoveryRetentionExtensionError('RECOVERY_RETENTION_INPUT_REQUIRED');}
function instant(value:unknown):number{
 require(typeof value==='string');const parsed=Date.parse(value);
 require(Number.isFinite(parsed)&&new Date(parsed).toISOString()===value);return parsed;
}

export function createRecoveryRetentionExtension(client:S3Client,bucket:string,timeoutMs=300000){
 const vault=createRecoveryVault(client,bucket,timeoutMs);
 return Object.freeze({async extend(artifact:RecoveryVaultArtifact,retainUntil:string,external:AbortSignal){
  let submitted=false;
  try{
   const signal=AbortSignal.any([external,AbortSignal.timeout(timeoutMs)]);signal.throwIfAborted();
   require(await client.config.maxAttempts()===1);
   const target=instant(retainUntil),now=Date.now();
   require(target>=instant(artifact.retainUntil)&&target>=now+7*86400000&&target<=now+500*86400000);
   // Snapshot caller-owned input before the first I/O. Existing verification
   // pins the version, compliance mode, exact ciphertext length and SHA-256.
   const receipt=Object.freeze({...artifact});await vault.verify(receipt,signal);
   const reference=Object.freeze({Bucket:bucket,Key:receipt.key,VersionId:receipt.versionId});
   async function readProtection(){
    const result=await client.send(new GetObjectRetentionCommand(reference),{abortSignal:signal});
    const protection=result.Retention;
    require(protection?.Mode==='COMPLIANCE'&&protection.RetainUntilDate instanceof Date);
    const until=protection.RetainUntilDate.getTime();require(Number.isFinite(until)&&until>=instant(receipt.retainUntil));return until;
   }
   const before=await readProtection();
   if(before<target){
    signal.throwIfAborted();submitted=true;
    await client.send(new PutObjectRetentionCommand({...reference,Retention:{Mode:'COMPLIANCE',RetainUntilDate:new Date(target)}}),{abortSignal:signal});
   }
   const after=await readProtection();signal.throwIfAborted();require(after>=target&&after>=before);
   return Object.freeze({...receipt,retainUntil:new Date(after).toISOString()});
  }catch(error){
   if(submitted)throw new RecoveryRetentionExtensionError('RECOVERY_RETENTION_WRITE_UNCERTAIN');
   if(error instanceof RecoveryRetentionExtensionError&&error.code==='RECOVERY_RETENTION_INPUT_REQUIRED')throw error;
   throw new RecoveryRetentionExtensionError('RECOVERY_RETENTION_VERIFY_FAILED');
  }
 }});
}
