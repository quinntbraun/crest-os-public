// Explicit, private Linux capture composition. This key signs software receipts;
// it is never an age decryption key or authority to complete a backup point.
import {createPrivateKey,createPublicKey} from 'node:crypto';
import {S3Client} from '@aws-sdk/client-s3';
import {readPrivateToolText} from './private-tool-files.ts';
import {createPinnedRecoveryReleaseDistribution} from './recovery-release-distribution.ts';
import {createRecoverySharedSoftwareDistribution} from './recovery-shared-software-distribution.ts';
import {sharedSoftwareSigningKeySha256,RecoverySharedSoftwareError} from './recovery-shared-software-reference.ts';
import {createPinnedRecoveryRun} from './recovery-run.ts';
import type {readRecoveryCaptureProfile} from './recovery-capture-profile.ts';
type Profile=ReturnType<ReturnType<typeof readRecoveryCaptureProfile>['forRecoveryTools']>;
export async function createPinnedSharedSoftwareRecoveryRun(profile:Profile,signal:AbortSignal){
 let client:S3Client|undefined;
 try{
  if(profile.schemaVersion!==3||!profile.softwareReuse)throw new RecoverySharedSoftwareError();
  const config=profile.softwareReuse,privateKey=createPrivateKey(await readPrivateToolText(config.privateKeyFile,16384,signal)),publicSource=await readPrivateToolText(config.publicKeyFile,16384,signal,false);
  // createPublicKey also accepts private PEMs. Refuse those explicitly so a
  // public, independently copied verification file cannot carry a signing key.
  if(!/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PUBLIC KEY-----\r?\n?$/.test(publicSource))throw new RecoverySharedSoftwareError();
  const publicKey=createPublicKey(publicSource);
  if(privateKey.asymmetricKeyType!=='ed25519'||publicKey.asymmetricKeyType!=='ed25519'||sharedSoftwareSigningKeySha256(privateKey)!==sharedSoftwareSigningKeySha256(publicKey))throw new RecoverySharedSoftwareError();
  client=new S3Client({region:profile.vault.region,endpoint:profile.vault.endpoint,forcePathStyle:true,maxAttempts:1,credentials:{accessKeyId:profile.vault.accessKeyId,secretAccessKey:profile.vault.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',requestHandler:{connectionTimeout:5000,requestTimeout:60000,throwOnRequestTimeout:true},logger:{debug(){},info(){},warn(){},error(){}}});
  const legacy=await createPinnedRecoveryReleaseDistribution(profile.tools),distribution=createRecoverySharedSoftwareDistribution(legacy,{businessId:profile.businessId,referenceDirectoryId:profile.referenceDirectoryId,registryDirectory:config.registryDirectory,privateKey,publicKey,client,bucket:profile.vault.bucket});
  const run=await createPinnedRecoveryRun(profile.tools,distribution),owned=client;signal.throwIfAborted();return Object.freeze({run,close:()=>owned.destroy()});
 }catch{client?.destroy();throw new RecoverySharedSoftwareError();}
}
