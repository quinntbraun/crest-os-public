// Worker archives retain the parent application's identity, but use the worker
// container ID. No configuration, credentials or runtime activation are implied.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {readRecoveryReleaseArchive} from './recovery-release-archive.ts';
import {recoveryReleaseFileLimit} from './recovery-release-files.ts';

const paths=['Dockerfile.file-worker','.dockerignore','scripts/install-file-worker-cli.mjs','scripts/start-file-worker.mjs','scripts/seal-file-worker-runtime.mjs','scripts/fetch-release-asset.mjs','scripts/build-file-worker-runtime.mjs','release/file-worker/runtime.json','deploy/file-worker/README.md','deploy/file-worker/compose.example.yaml','tests/integration/file-worker-runtime.test.mjs'];
export class RecoveryFileWorkerDistributionError extends Error{constructor(){super('RECOVERY_FILE_WORKER_DISTRIBUTION_REVIEW_REQUIRED');this.name='RecoveryFileWorkerDistributionError';}}
function require(value:unknown):asserts value{if(!value)throw new RecoveryFileWorkerDistributionError();}
function exact(value:unknown,fields:string[]):asserts value is Record<string,unknown>{require(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...fields].sort().join(','));}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const image=(value:unknown):value is string=>typeof value==='string'&&/^sha256:[a-f0-9]{64}$/.test(value);
type Parent=Readonly<{buildIdentity:unknown;release:Readonly<{sourceCommit:string;appReleaseId:string;migrationRegistrySha256:string;sourceSchemaVersion:number;containerImageId:string|null}>}>;
function archive(value:unknown,file:string){exact(value,['file','byteSize','sha256']);require(value.file===file&&Number.isSafeInteger(value.byteSize)&&Number(value.byteSize)>0&&Number(value.byteSize)<=recoveryReleaseFileLimit&&sha(value.sha256));return Object.freeze({file,byteSize:Number(value.byteSize),sha256:value.sha256});}
export function readRecoveryFileWorkerManifest(value:unknown,parent:Parent){
 try{
  exact(value,['schemaVersion','role','applicationImageId','workerImageId','application','workerSourceSha256','source','archive','sourceArchive','runtimeReceipt','productionActivation','productionRecoveryAccepted']);
  require(value.schemaVersion===2&&value.role==='trusted-file-worker'&&value.productionActivation===false&&value.productionRecoveryAccepted===false&&image(value.workerImageId)&&value.workerImageId!==parent.release.containerImageId&&value.applicationImageId===parent.release.containerImageId&&isDeepStrictEqual(value.application,parent.buildIdentity)&&sha(value.workerSourceSha256));
  require(Array.isArray(value.source)&&value.source.length===paths.length);
  const source=value.source.map((entry,index)=>{exact(entry,['path','byteSize','sha256']);require(entry.path===paths[index]&&Number.isSafeInteger(entry.byteSize)&&Number(entry.byteSize)>0&&Number(entry.byteSize)<=1048576&&sha(entry.sha256));return Object.freeze({path:entry.path as string,byteSize:Number(entry.byteSize),sha256:entry.sha256});});
  require(createHash('sha256').update(JSON.stringify(source)).digest('hex')===value.workerSourceSha256);
  const application=Object.freeze({...parent.buildIdentity as Record<string,unknown>});
  const receipt=value.runtimeReceipt;exact(receipt,['schemaVersion','role','application','hashes','productionActivation']);require(receipt.schemaVersion===1&&receipt.role==='trusted-file-worker'&&receipt.productionActivation===false&&isDeepStrictEqual(receipt.application,parent.buildIdentity));
  const hashes=receipt.hashes;exact(hashes,['/opt/crest-file-worker/runtime.json','/opt/crest-file-worker/start-file-worker.mjs','/usr/bin/docker']);require(Object.values(hashes).every(sha)&&hashes['/opt/crest-file-worker/runtime.json']===source.find(entry=>entry.path==='release/file-worker/runtime.json')?.sha256&&hashes['/opt/crest-file-worker/start-file-worker.mjs']===source.find(entry=>entry.path==='scripts/start-file-worker.mjs')?.sha256);
  return Object.freeze({...value,schemaVersion:2 as const,workerImageId:value.workerImageId,applicationImageId:value.applicationImageId as string,application,source:Object.freeze(source),archive:archive(value.archive,'file-worker-image.tar'),sourceArchive:archive(value.sourceArchive,'file-worker-source.tar'),runtimeReceipt:Object.freeze({...receipt,application,hashes:Object.freeze({...hashes})}),release:Object.freeze({...parent.release,containerImageId:value.workerImageId})});
 }catch{throw new RecoveryFileWorkerDistributionError();}
}
export function readRecoveryFileWorkerIndex(value:unknown,parent:Parent){
 try{
  exact(value,['manifest','archives']);const manifest=readRecoveryFileWorkerManifest(value.manifest,parent);require(Array.isArray(value.archives)&&value.archives.length===2);
  const archives=value.archives.map((value,index)=>{const entry=readRecoveryReleaseArchive(value),expected=index===0?manifest.sourceArchive:manifest.archive;require(entry.kind===(index===0?'source':'image')&&isDeepStrictEqual(entry.release,manifest.release)&&entry.byteSize===expected.byteSize&&entry.sha256===expected.sha256);return entry;});
  return Object.freeze({manifest,archives:Object.freeze(archives)});
 }catch{throw new RecoveryFileWorkerDistributionError();}
}
