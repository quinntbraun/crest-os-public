// Synthetic release rehearsal only. Original archives and manifests stay intact.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createWriteStream,constants} from 'node:fs';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Transform,Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip,createGunzip} from 'node:zlib';
import {openRecoveryReleaseFile,hashRecoveryReleaseFile,recoveryReleaseFileLimit} from '../src/tooling/recovery-release-files.ts';
import {readRecoveryReleaseManifest} from '../src/tooling/recovery-release-distribution.ts';
import {readRecoveryFileWorkerManifest} from '../src/tooling/recovery-file-worker-distribution.ts';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function compressRecoveryImage(input,output,expected,signal){
 let original,compressed;
 try{
  signal.throwIfAborted();
  assert(isAbsolute(input)&&isAbsolute(output)&&resolve(input)!==resolve(output));
  assert(expected&&Object.keys(expected).sort().join(',')==='byteSize,sha256');
  assert(Number.isSafeInteger(expected.byteSize)&&expected.byteSize>0&&expected.byteSize<=recoveryReleaseFileLimit&&/^[a-f0-9]{64}$/.test(expected.sha256));
  original=await openRecoveryReleaseFile(input);assert.equal(original.byteSize,expected.byteSize);
  const inputHash=createHash('sha256');let inputBytes=0;
  await pipeline(original.stream(signal),new Transform({transform(bytes,_,next){inputBytes+=bytes.length;inputHash.update(bytes);next(null,bytes);}}),createGzip({level:6}),createWriteStream(output,{flags:'wx',mode:0o600}),{signal});
  await original.verifyUnchanged();assert.equal(inputBytes,expected.byteSize);assert.equal(inputHash.digest('hex'),expected.sha256);
  compressed=await openRecoveryReleaseFile(output);
  const compressedHash=createHash('sha256'),restoredHash=createHash('sha256');let compressedBytes=0,restoredBytes=0;
  await pipeline(compressed.stream(signal),new Transform({transform(bytes,_,next){compressedBytes+=bytes.length;compressedHash.update(bytes);next(null,bytes);}}),createGunzip(),new Writable({write(bytes,_,next){restoredBytes+=bytes.length;if(restoredBytes>expected.byteSize)return next(Error('DECOMPRESSED_IMAGE_SIZE_REFUSED'));restoredHash.update(bytes);next();}}),{signal});
  await compressed.verifyUnchanged();assert.equal(compressedBytes,compressed.byteSize);assert.equal(restoredBytes,expected.byteSize);assert.equal(restoredHash.digest('hex'),expected.sha256);
  return Object.freeze({codec:'gzip',byteSize:compressedBytes,sha256:compressedHash.digest('hex'),originalByteSize:inputBytes,originalSha256:expected.sha256,losslessVerified:true});
 }catch{throw Error('RECOVERY_IMAGE_COMPRESSION_REVIEW_REQUIRED');}
 finally{await compressed?.close();await original?.close();}
}

let stage='input';
async function main(){
 assert.equal(process.env.CREST_ENV,'test');const [applicationPath,packagePath,...extra]=process.argv.slice(2);assert(applicationPath&&packagePath&&!extra.length);
 stage='application_manifest';
 const applicationBytes=await readFile(applicationPath),application=JSON.parse(applicationBytes),parent=readRecoveryReleaseManifest(application);
 stage='worker_manifest';const packaged=JSON.parse(await readFile(packagePath));assert.equal(packaged.status,'FILE_WORKER_RUNTIME_PACKAGED');assert.equal(packaged.productionActivation,false);
 const workerDirectory=resolve(packaged.directory),local=resolve('.local');
 assert(workerDirectory.startsWith(local+'/file-worker-runtime-')||workerDirectory.startsWith(local+'\\file-worker-runtime-'));
 assert.match(workerDirectory.slice(local.length+1),/^file-worker-runtime-[a-f0-9-]{36}$/);
 const workerBytes=await readFile(join(workerDirectory,'manifest.json')),worker=JSON.parse(workerBytes);readRecoveryFileWorkerManifest(worker,parent);
 assert.equal(packaged.workerImageId,worker.workerImageId);assert.equal(packaged.archiveBytes,worker.archive.byteSize);
 stage='output_directory';const root=resolve('.local','recovery-compression-'+randomUUID()),workerOutput=join(root,'worker');await mkdir(root);await mkdir(workerOutput);
 const signal=AbortSignal.timeout(600000),measurements=[];
 async function stageArchives(role,manifest,directory,destination){
  const image=manifest.imageArchive??manifest.archive,expected={byteSize:image.byteSize,sha256:image.sha256};
  const result=await compressRecoveryImage(resolve(directory,image.file),join(destination,image.file),expected,signal);
  const source=manifest.sourceArchive,sourcePath=resolve(directory,source.file),sourceOutput=join(destination,source.file);
  const sourceDigest=await hashRecoveryReleaseFile(sourcePath,signal);assert.equal(sourceDigest.sha256,source.sha256);assert.equal(sourceDigest.byteSize,source.byteSize);
  await copyFile(sourcePath,sourceOutput,constants.COPYFILE_EXCL);assert.deepEqual(await hashRecoveryReleaseFile(sourceOutput,signal),sourceDigest);
  measurements.push({role,...result});return {...image,byteSize:result.byteSize,sha256:result.sha256};
 }
 stage='application_archive';const imageArchive=await stageArchives('application',application,dirname(resolve(applicationPath)),root);
 const candidate={...application,imageArchive,distributionDigest:'sha256:'+imageArchive.sha256};readRecoveryReleaseManifest(candidate);
 stage='worker_archive';const archive=await stageArchives('worker',worker,workerDirectory,workerOutput),candidateWorker={...worker,archive};readRecoveryFileWorkerManifest(candidateWorker,readRecoveryReleaseManifest(candidate));
 stage='copied_manifests';const applicationManifest=join(root,'build-manifest.json'),workerManifest=join(workerOutput,'manifest.json');
 await writeFile(applicationManifest,JSON.stringify(candidate,null,2)+'\n',{flag:'wx',mode:0o600});await writeFile(workerManifest,JSON.stringify(candidateWorker,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify({profile:'crest.recovery-compression-rehearsal.v1',applicationManifest,workerManifest,sourceCommit:application.sourceCommit,buildIdentity:application.buildIdentity,originalApplicationManifestSha256:sha(applicationBytes),originalWorkerManifestSha256:sha(workerBytes),measurements,totalOriginalImageBytes:measurements.reduce((sum,m)=>sum+m.originalByteSize,0),totalCompressedImageBytes:measurements.reduce((sum,m)=>sum+m.byteSize,0),originalsPreserved:true,actualRecoveryAccepted:false,providerRecoveryAccepted:false,productionActivation:false},null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('RECOVERY_COMPRESSION_REHEARSAL_FAILED:'+stage);process.exitCode=1;});
