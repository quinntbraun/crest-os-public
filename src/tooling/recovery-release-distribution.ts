import {recoverySourceProfileMatches} from './recovery-source-profile.ts';
// Independent custody of both release archives and their exact build manifest.
// This does not certify CI authorship, activate a release or include private keys.
import {randomUUID} from 'node:crypto';
import {unlink} from 'node:fs/promises';
import {captureRecoveryReleaseArchive} from './recovery-release-archive.ts';
import {readRecoveryFileWorkerManifest} from './recovery-file-worker-distribution.ts';
import {recoveryReleaseFileLimit,hashRecoveryReleaseFile} from './recovery-release-files.ts';
import {recoveryVaultArtifactKey} from './recovery-vault.ts';
import {createRecoveryFileEncryption,createRecoveryReleaseFileEncryption,createPinnedRecoveryFileEncryption,createPinnedRecoveryReleaseFileEncryption} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import type {createRecoveryAttempt} from './recovery-attempt.ts';
import type {createRecoveryVault} from './recovery-vault.ts';

export class RecoveryReleaseDistributionError extends Error{constructor(){super('RECOVERY_RELEASE_DISTRIBUTION_REVIEW_REQUIRED');this.name='RecoveryReleaseDistributionError';}}
function require(value:unknown):asserts value{if(!value)throw new RecoveryReleaseDistributionError();}
function exact(value:unknown,fields:string[]):asserts value is Record<string,unknown>{require(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...fields].sort().join(','));}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const commit=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
function archive(value:unknown,file:string){exact(value,['file','byteSize','sha256']);require(value.file===file&&Number.isSafeInteger(value.byteSize)&&Number(value.byteSize)>0&&Number(value.byteSize)<=recoveryReleaseFileLimit&&sha(value.sha256));return Object.freeze({file,byteSize:value.byteSize as number,sha256:value.sha256});}

// Closed current format. Historical manifests are not relabeled or activated.
export function readRecoveryReleaseManifest(value:unknown){
 try{
  exact(value,['formatVersion','sourceCommit','workingTreeDirty','nodeVersion','packageManager','lockfileSha256','migrationRegistrySha256','canonicalMaintenanceSha256','toolchainSha256','compatibility','containerImageId','buildIdentity','distributionDigest','imageArchive','sourceArchive','productionActivation']);
  require(value.formatVersion===2&&commit(value.sourceCommit)&&value.workingTreeDirty===false&&value.nodeVersion==='24.22.0'&&value.packageManager==='npm@11.19.1');
  for(const field of ['lockfileSha256','migrationRegistrySha256','canonicalMaintenanceSha256','toolchainSha256'])require(sha(value[field]));
  const c=value.compatibility;exact(c,['schemaVersion','appVersion','databaseMajor','schemaMinimum','schemaMaximum','reportVersion','commandVersion','productionActivation']);require(c.schemaVersion===1&&c.appVersion==='0.1.0'&&c.databaseMajor===17&&c.schemaMinimum===0&&recoverySourceProfileMatches(c.schemaMaximum,value.migrationRegistrySha256)&&c.reportVersion===0&&c.commandVersion===1&&['blocked','ready'].includes(c.productionActivation as string));
  const b=value.buildIdentity;exact(b,['schemaVersion','appReleaseId','sourceContentSha256','migrationRegistrySha256','sourceSchemaVersion']);require(b.schemaVersion===1&&commit(b.appReleaseId)&&sha(b.sourceContentSha256)&&b.appReleaseId===b.sourceContentSha256.slice(0,40)&&b.migrationRegistrySha256===value.migrationRegistrySha256&&recoverySourceProfileMatches(b.sourceSchemaVersion,b.migrationRegistrySha256)&&b.sourceSchemaVersion===c.schemaMaximum&&((b.sourceSchemaVersion!==139&&b.sourceSchemaVersion!==140&&b.sourceSchemaVersion!==141&&b.sourceSchemaVersion!==142&&b.sourceSchemaVersion!==143&&b.sourceSchemaVersion!==144)||value.productionActivation==='blocked'&&c.productionActivation==='blocked'));
  require(typeof value.containerImageId==='string'&&/^sha256:[a-f0-9]{64}$/.test(value.containerImageId)&&value.productionActivation==='blocked');
  const imageArchive=archive(value.imageArchive,'crest-os-image.tar'),sourceArchive=archive(value.sourceArchive,'crest-os-source.tar');require(value.distributionDigest==='sha256:'+imageArchive.sha256);
  return Object.freeze({...value,compatibility:Object.freeze({...c}),buildIdentity:Object.freeze({...b}),imageArchive,sourceArchive,release:Object.freeze({sourceCommit:value.sourceCommit,appReleaseId:b.appReleaseId,migrationRegistrySha256:value.migrationRegistrySha256 as string,sourceSchemaVersion:b.sourceSchemaVersion,containerImageId:value.containerImageId})});
 }catch{throw new RecoveryReleaseDistributionError();}
}

type Input=Readonly<{manifest:unknown;sourcePath:string;imagePath:string;workspace:string;recipient:string;retainUntil:string;partByteSize?:number;fileWorker?:Readonly<{manifest:unknown;sourcePath:string;imagePath:string}>}>;
type Ports=Readonly<{attempt:Pick<Awaited<ReturnType<typeof createRecoveryAttempt>>,'view'|'publish'>;vault:Pick<ReturnType<typeof createRecoveryVault>,'publishEncryptedFile'>}>;
function compose(encrypt:ReturnType<typeof createRecoveryReleaseFileEncryption>,seal:ReturnType<typeof createRecoveryFileEncryption>){
 return async(input:Input,ports:Ports,signal:AbortSignal)=>{
  try{
   signal.throwIfAborted();const request=Object.freeze({...input,...(input.fileWorker?{fileWorker:Object.freeze({...input.fileWorker})}:{})}),manifest=readRecoveryReleaseManifest(request.manifest),state=ports.attempt.view(),until=Date.parse(request.retainUntil);
   require(!state.reviewRequired&&state.header.appReleaseId===manifest.release.appReleaseId&&state.header.migrationRegistrySha256===manifest.release.migrationRegistrySha256&&state.header.sourceSchemaVersion===manifest.release.sourceSchemaVersion&&Number.isFinite(until)&&new Date(until).toISOString()===request.retainUntil&&until>=Date.now()+7*86400000&&until<=Date.now()+500*86400000&&request.sourcePath!==request.imagePath);
   // Verify both before the first dispatch. Each producer repeats its own full
   // plan and per-part checks to detect later changes; no plaintext parts exist.
   const worker=request.fileWorker?readRecoveryFileWorkerManifest(request.fileWorker.manifest,manifest):undefined;
   const checks=[[request.sourcePath,manifest.sourceArchive],[request.imagePath,manifest.imageArchive],...(worker&&request.fileWorker?[[request.fileWorker.sourcePath,worker.sourceArchive],[request.fileWorker.imagePath,worker.archive]] as const:[])] as const;
   require(new Set(checks.map(([path])=>path)).size===checks.length);
   for(const [path,expected]of checks){const actual=await hashRecoveryReleaseFile(path,signal);require(actual.byteSize===expected.byteSize&&actual.sha256===expected.sha256);}
   const sources=[];for(const kind of ['source','image'] as const)sources.push((await captureRecoveryReleaseArchive({kind,release:manifest.release,path:kind==='source'?request.sourcePath:request.imagePath,expected:kind==='source'?manifest.sourceArchive:manifest.imageArchive,workspace:request.workspace,recipient:request.recipient,retainUntil:request.retainUntil,...request.partByteSize?{partByteSize:request.partByteSize}:{}},{encrypt,...ports},signal)).forRecoveryTools());
   const workerArchives=[];
   if(worker&&request.fileWorker)for(const kind of ['source','image'] as const)workerArchives.push((await captureRecoveryReleaseArchive({kind,release:worker.release,path:kind==='source'?request.fileWorker.sourcePath:request.fileWorker.imagePath,expected:kind==='source'?worker.sourceArchive:worker.archive,workspace:request.workspace,recipient:request.recipient,retainUntil:request.retainUntil,...request.partByteSize?{partByteSize:request.partByteSize}:{}},{encrypt,...ports},signal)).forRecoveryTools());
   const {release,...buildManifest}=manifest,workerManifest=worker?Object.fromEntries(Object.entries(worker).filter(([key])=>key!=='release')):undefined,index=Object.freeze({profile:worker?'crest.private-release-distribution.v2' as const:'crest.private-release-distribution.v1' as const,pointId:state.header.pointId,release,buildManifest,archives:Object.freeze(sources),...(worker?{fileWorker:Object.freeze({manifest:workerManifest,archives:Object.freeze(workerArchives)})}:{}),configurationIncluded:false as const,offlineKeyCustodyVerified:false as const,applicationLoaded:false as const,completeBackup:false as const}),bytes=Buffer.from(JSON.stringify(index)+'\n');require(bytes.length<=1048576);let encrypted;
   try{encrypted=(await seal({workspace:request.workspace,recipient:request.recipient,bytes},signal)).forRecoveryTools();}finally{bytes.fill(0);}
   const artifactId=randomUUID(),artifact=await ports.attempt.publish({artifactId,purpose:'application',byteSize:encrypted.ciphertext.byteSize,sha256:encrypted.ciphertext.sha256,retainUntil:request.retainUntil},encrypted.path,ports.vault,signal);require(artifact.key===recoveryVaultArtifactKey(state.header.pointId,artifactId)&&artifact.byteSize===encrypted.ciphertext.byteSize&&artifact.sha256===encrypted.ciphertext.sha256&&artifact.retainUntil===request.retainUntil);await unlink(encrypted.path);signal.throwIfAborted();
   const evidence=Object.freeze({profile:'crest.verified-release-distribution.v1' as const,pointId:state.header.pointId,release,manifest:artifact,manifestPlaintext:encrypted.plaintext,configurationIncluded:false as const,offlineKeyCustodyVerified:false as const,applicationLoaded:false as const,completeBackup:false as const});return Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw new RecoveryReleaseDistributionError();}});
  }catch{throw new RecoveryReleaseDistributionError();}
 };
}
export function createRecoveryReleaseDistribution(launch:RecoveryCaptureLauncher){return compose(createRecoveryReleaseFileEncryption(launch),createRecoveryFileEncryption(launch));}
export async function createPinnedRecoveryReleaseDistribution(tools:Readonly<{pgDump:string;age:string}>){return compose(await createPinnedRecoveryReleaseFileEncryption(tools),await createPinnedRecoveryFileEncryption(tools));}
