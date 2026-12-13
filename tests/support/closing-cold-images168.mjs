import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {open} from 'node:fs/promises';
import {verifiedRecoveryReleaseFile} from '../../src/tooling/recovery-database-capture.ts';
import {hashRecoveryReleaseFile} from '../../src/tooling/recovery-release-files.ts';
import {createRecoveryImageIdentityVerifier} from '../../src/tooling/recovery-image-identity.ts';
import {createRecoveryFileWorkerIdentityVerifier} from '../../src/tooling/recovery-file-worker-identity.ts';

// Explicit test-only operator import into the local daemon. It is not a normal
// loader/admission path, independent daemon, service start or durable journal.
export async function exerciseColdClosingImages168({pointFiles,signal}){
 assert.equal(process.env.CREST_ENV,'test');const docker=process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker';let commands=0;
 const launch=args=>{commands++;return spawn(docker,args,{stdio:['pipe','pipe','pipe'],windowsHide:true});},application=createRecoveryImageIdentityVerifier(launch),worker=createRecoveryFileWorkerIdentityVerifier(launch),input={sourceArchive:pointFiles.fileWorker.sourceArchive,imageArchive:pointFiles.fileWorker.imageArchive,workerManifest:pointFiles.fileWorker.manifest,applicationManifest:pointFiles.application.manifest};
 await assert.rejects(worker({...input,imageArchive:input.imageArchive.forRecoveryTools()},signal));await assert.rejects(worker({...input,sourceArchive:pointFiles.application.sourceArchive},signal));await assert.rejects(application({archive:input.imageArchive,buildManifest:input.applicationManifest},signal));assert.equal(commands,0);
 const source=verifiedRecoveryReleaseFile(input.sourceArchive),file=await open(source.path,'r+'),original=Buffer.alloc(1);try{assert.equal((await file.read(original,0,1,0)).bytesRead,1);await file.write(Buffer.from([original[0]^255]),0,1,0);await file.sync();await assert.rejects(worker(input,signal));assert.equal(commands,0);}finally{await file.write(original,0,1,0);await file.sync();await file.close();original.fill(0);}
 for(const token of [pointFiles.application.imageArchive,pointFiles.fileWorker.imageArchive]){const file=verifiedRecoveryReleaseFile(token),expected={byteSize:file.byteSize,sha256:file.sha256};assert.deepEqual(await hashRecoveryReleaseFile(file.path,signal),expected);execFileSync(docker,['image','load','--quiet','--input',file.path],{encoding:'utf8',timeout:120000,maxBuffer:1048576,stdio:['ignore','pipe','pipe'],windowsHide:true});assert.deepEqual(await hashRecoveryReleaseFile(file.path,signal),expected);}
 const app=await application({archive:pointFiles.application.imageArchive,buildManifest:pointFiles.application.manifest},signal),workerResult=await worker(input,signal),appProof=app.forRecoveryTools(),workerProof=workerResult.forRecoveryTools();assert.throws(()=>JSON.stringify(app));assert.throws(()=>JSON.stringify(workerResult));assert.equal(appProof.compiledAndFileIdentityVerified,true);assert.equal(workerProof.compiledApplicationAndWorkerReceiptVerified,true);assert.equal(workerProof.pinnedRuntimeHashesVerified,true);assert.equal(workerProof.applicationImageId,appProof.imageId);
 return {authenticatedRecoveredImagesImported:true,applicationCompiledAndFileIdentityVerified:true,workerApplicationAndReceiptVerified:true,workerPinnedRuntimeHashesVerified:true,rawForeignAndChangedArchivesRefusedBeforeProbe:true,offlineUnprivilegedProbesVerified:true,applicationImageId:appProof.imageId,workerImageId:workerProof.imageId,independentDaemonVerified:false,businessServicesStarted:false,sourceCredentialsFenced:false,normalRecoveryAdmission:false,runtimeActivated:false};
}
