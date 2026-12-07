// Offline inspection of a separately imported, authenticated worker image.
// No profile, provider, daemon socket, decoder, business service or grants start.
import {randomUUID} from 'node:crypto';
import {lstat} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {verifiedRecoveryReleaseFile} from './recovery-database-capture.ts';
import {readRecoveryReleaseManifest} from './recovery-release-distribution.ts';
import {readRecoveryFileWorkerManifest} from './recovery-file-worker-distribution.ts';
import {hashRecoveryReleaseFile} from './recovery-release-files.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import {createRecoveryImageCommandRunner} from './recovery-image-identity.ts';
import type {RecoveryImageIdentityLauncher} from './recovery-image-identity.ts';

type Stage='archive'|'binding'|'probe'|'identity'|'recheck'|'cleanup';
export class RecoveryFileWorkerIdentityError extends Error{readonly stage:Stage;constructor(stage:Stage){super('RECOVERY_FILE_WORKER_IDENTITY_REVIEW_REQUIRED');this.name='RecoveryFileWorkerIdentityError';this.stage=stage;}}
function require(value:unknown):asserts value{if(!value)throw Error('REVIEW_REQUIRED');}
const probe="import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{isDeepStrictEqual}from'node:util';const app=await import('/app/server/application.mjs'),identity=JSON.parse(readFileSync('/app/server/build-identity.json','utf8')),receipt=JSON.parse(readFileSync('/opt/crest-file-worker/build-receipt.json','utf8')),runtime=JSON.parse(readFileSync('/opt/crest-file-worker/runtime.json','utf8'));if(!isDeepStrictEqual(app.getServerBuildIdentity(),identity)||!isDeepStrictEqual(receipt.application,identity))throw Error('IDENTITY_MISMATCH');const hashes={};for(const path of ['/opt/crest-file-worker/runtime.json','/opt/crest-file-worker/start-file-worker.mjs','/usr/bin/docker'])hashes[path]=createHash('sha256').update(readFileSync(path)).digest('hex');if(runtime.executableSha256!==hashes['/usr/bin/docker'])throw Error('CLI_MISMATCH');console.log(JSON.stringify({identity,receipt,hashes,uid:process.getuid()}));";
export function createRecoveryFileWorkerIdentityVerifier(launch:RecoveryImageIdentityLauncher){
 const command=createRecoveryImageCommandRunner(launch);
 return async(input:Readonly<{sourceArchive:unknown;imageArchive:unknown;workerManifest:unknown;applicationManifest:unknown}>,external:AbortSignal)=>{
  let stage:Stage='archive',launched=false,failed=false,evidence:Readonly<Record<string,unknown>>|undefined;const signal=AbortSignal.any([external,AbortSignal.timeout(30000)]),name='crest-recovery-worker-probe-'+randomUUID();
  try{
   signal.throwIfAborted();const source=verifiedRecoveryReleaseFile(input.sourceArchive),image=verifiedRecoveryReleaseFile(input.imageArchive);require(source.kind==='source'&&image.kind==='image');
   stage='binding';const parent=readRecoveryReleaseManifest(input.applicationManifest),worker=readRecoveryFileWorkerManifest(input.workerManifest,parent);
   require(isDeepStrictEqual(source.release,worker.release)&&isDeepStrictEqual(image.release,worker.release)&&source.byteSize===worker.sourceArchive.byteSize&&source.sha256===worker.sourceArchive.sha256&&image.byteSize===worker.archive.byteSize&&image.sha256===worker.archive.sha256);
   async function files(){for(const file of [source,image]){const info=await lstat(file.path);require(info.isFile()&&!info.isSymbolicLink()&&(process.platform!=='linux'||((info.mode&0o077)===0&&info.uid===process.getuid!())));require(isDeepStrictEqual(await hashRecoveryReleaseFile(file.path,signal),{byteSize:file.byteSize,sha256:file.sha256}));}}await files();
   stage='probe';launched=true;const observed=await command(['run','--name',name,'--rm','--pull=never','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','node','--memory','256m','--pids-limit','64','--no-healthcheck','--entrypoint','node',worker.workerImageId,'--conditions=react-server','--input-type=module','-e',probe],signal);
   stage='identity';const parsed=parseRecoveryJson(observed.stdout,65536);require(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)&&Object.keys(parsed).sort().join(',')==='hashes,identity,receipt,uid');const result=parsed as Record<string,unknown>;require(result.uid===1000&&isDeepStrictEqual(result.identity,parent.buildIdentity)&&isDeepStrictEqual(result.receipt,worker.runtimeReceipt)&&isDeepStrictEqual(result.hashes,worker.runtimeReceipt.hashes));
   stage='recheck';await files();evidence=Object.freeze({profile:'crest.recovered-file-worker-identity.v1',appReleaseId:parent.release.appReleaseId,sourceSchemaVersion:parent.release.sourceSchemaVersion,imageId:worker.workerImageId,applicationImageId:parent.release.containerImageId,sourceArchiveSha256:source.sha256,imageArchiveSha256:image.sha256,archivesAuthenticated:true,compiledApplicationAndWorkerReceiptVerified:true,pinnedRuntimeHashesVerified:true,imageImportedByThisVerifier:false,independentHostVerified:false,workerServiceStarted:false,runtimeActivated:false,completeBackup:false});
  }catch{failed=true;}finally{if(launched){try{const cleanup=AbortSignal.timeout(10000);await command(['container','rm','--force',name],cleanup,true);const remaining=await command(['container','ls','--all','--quiet','--filter','name='+name],cleanup);require(remaining.stdout.trim()==='');}catch{stage='cleanup';failed=true;}}}
  if(failed||!evidence)throw new RecoveryFileWorkerIdentityError(stage);const result=evidence;return Object.freeze({forRecoveryTools:()=>result,toJSON():never{throw new RecoveryFileWorkerIdentityError('identity');}});
 };
}
