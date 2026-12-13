// Synthetic-only application/worker recovery rehearsal. Production capture uses
// its private profile; this fixture never provisions or contacts a live vault.
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {mkdir,mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {createRecoverySharedSoftwareDistribution} from '../../src/tooling/recovery-shared-software-distribution.ts';
import {createRecoveryReleaseDistribution} from '../../src/tooling/recovery-release-distribution.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {createRecoveryAttempt} from '../../src/tooling/recovery-attempt.ts';
import {recoveryVaultArtifactKey} from '../../src/tooling/recovery-vault.ts';
export async function sharedSoftwareActualCaptureFixture({workspace,client,vault,header,referenceDirectoryId,distribution,recipient,retainUntil,createReader,launch,countWrites}){
 assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_SHARED_SOFTWARE_RUN,'1');assert.equal(distribution.imageKind,'actual');assert(distribution.fileWorker);assert.equal(typeof countWrites,'function');
 const keys=generateKeyPairSync('ed25519'),registryDirectory=join(workspace,'shared-software-registry');await mkdir(registryDirectory,{mode:0o700});
 const configuration={businessId:header.businessId,referenceDirectoryId,registryDirectory,privateKey:keys.privateKey,publicKey:keys.publicKey,client,bucket:'crest-test-vault'},createShared=()=>createRecoverySharedSoftwareDistribution(createRecoveryReleaseDistribution(launch),configuration),pointId=randomUUID(),preHeader={...header,pointId},artifacts=[];
 const attempt=process.platform==='linux'?await createRecoveryAttempt(await mkdtemp(join(workspace,'shared-journal-')),preHeader):{
  view:()=>({header:preHeader,artifacts,reviewRequired:false,completeBackup:false}),
  async publish(reservation,path,vault,signal){signal.throwIfAborted();const artifact=await vault.publishEncryptedFile({key:recoveryVaultArtifactKey(pointId,reservation.artifactId),path,retainUntil:reservation.retainUntil},signal);artifacts.push({reservation,state:'verified',artifact});return artifact;}
 };
 try{
  await withRecoveryBackupLease(await createReader(),header.businessId,new AbortController().signal,lease=>createShared()({...distribution,workspace,recipient,retainUntil},{attempt,vault,assertLease:()=>lease.assertHeld()},lease.signal));
 }finally{await attempt.close?.();}
 const restarted=createShared();
 return Object.freeze({
  publicRecovery:Object.freeze({recipient,publicKey:keys.publicKey.export({type:'spki',format:'pem'})}),
  async distribute(input,ports,signal){
   const before=countWrites(),result=await restarted(input,ports,signal),reference=result.forRecoveryTools();
   assert.equal(reference.pointId,header.pointId);assert.equal(reference.software.originPointId,pointId);assert.notEqual(reference.software.originPointId,reference.pointId);assert.equal(countWrites(),before,'SOFTWARE_REUSE_MUST_NOT_UPLOAD_ARCHIVES');return result;
  }
 });
}
