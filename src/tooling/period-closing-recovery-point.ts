import 'server-only';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,unlink,mkdtemp,rm,lstat,realpath} from 'node:fs/promises';
import {resolve,join,dirname,basename,isAbsolute} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import {createRecoveryFileEncryption,createRecoveryArtifactRestore,createRecoveryReleaseArchiveRestore} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import {periodClosing168OriginalContext} from './period-closing168-recovery.ts';
import {createPeriodClosing168OriginalIndexCapture} from './period-closing-original-index.ts';
import {closingOriginalBinding,closingOriginalArtifact,closingOriginalPlaintext} from './period-closing-original-index-contract.ts';
import {createPeriodClosing168DataRestore,verifiedPeriodClosing168PreparedData} from './period-closing-data-restore.ts';
import {createRecoveryReleaseDistribution,readRecoveryReleaseManifest} from './recovery-release-distribution.ts';
import {createRecoveryConfigurationArchive,readRecoveryConfiguration} from './recovery-configuration.ts';
import {readRecoveryReleaseArchive} from './recovery-release-archive.ts';
import {readRecoveryFileWorkerManifest,readRecoveryFileWorkerIndex} from './recovery-file-worker-distribution.ts';

type IndexCapture=Parameters<ReturnType<typeof createPeriodClosing168OriginalIndexCapture>>[0];
type Distribution=Parameters<ReturnType<typeof createRecoveryReleaseDistribution>>[0];
type Configuration=Parameters<ReturnType<typeof createRecoveryConfigurationArchive>>[0];
type Ports=Parameters<ReturnType<typeof createRecoveryReleaseDistribution>>[1];
type Input=IndexCapture&Readonly<{distribution:Pick<Distribution,'manifest'|'sourcePath'|'imagePath'|'partByteSize'>&{fileWorker:NonNullable<Distribution['fileWorker']>};configuration:Pick<Configuration,'source'|'expected'>}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_RECOVERY_POINT_REQUIRED');}
function row(value:unknown){require(value&&typeof value==='object'&&!Array.isArray(value));return value as Record<string,unknown>;}
function exactRow(value:unknown,fields:string[]){require(exact(value,fields));return value;}
const sha=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
function settingsBinding(binding:ReturnType<typeof closingOriginalBinding>,referenceDirectoryId:unknown){require(typeof referenceDirectoryId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(referenceDirectoryId));return Object.freeze({businessId:binding.businessId,appReleaseId:binding.appReleaseId,migrationRegistrySha256:binding.baseMigrationRegistrySha256,sourceSchemaVersion:167 as const,referenceDirectoryId});}

// Existing encrypted artifacts are retained together; this is a candidate
// custody record, never a normal recovery authorization or completion marker.
export function createPeriodClosing168RecoveryPointCapture(launch:RecoveryCaptureLauncher){
 const indexCapture=createPeriodClosing168OriginalIndexCapture(launch),distributionCapture=createRecoveryReleaseDistribution(launch),configurationCapture=createRecoveryConfigurationArchive(launch),encrypt=createRecoveryFileEncryption(launch);
 return async(input:Input,ports:Ports,signal:AbortSignal)=>{
  try{
   signal.throwIfAborted();const source=periodClosing168OriginalContext(input.capture),header=ports.attempt.view().header;require(source&&!ports.attempt.view().reviewRequired&&header.businessId===source.businessId);
   const binding=closingOriginalBinding({pointId:header.pointId,businessId:source.businessId,snapshotId:source.snapshotId,appReleaseId:header.appReleaseId,baseSchemaVersion:167,baseMigrationRegistrySha256:header.migrationRegistrySha256,candidateVersion:168,databaseCiphertextSha256:source.databaseCiphertextSha256,inventoryCiphertextSha256:source.inventoryCiphertextSha256});
   const manifest=readRecoveryReleaseManifest(input.distribution.manifest),worker=readRecoveryFileWorkerManifest(input.distribution.fileWorker.manifest,manifest),expected=settingsBinding(binding,input.configuration.expected.referenceDirectoryId),recipe=readRecoveryConfiguration(input.configuration.source,expected);
   require(manifest.release.appReleaseId===binding.appReleaseId&&manifest.release.migrationRegistrySha256===binding.baseMigrationRegistrySha256&&manifest.release.sourceSchemaVersion===167&&isDeepStrictEqual(input.configuration.expected,expected));
   const {release:_appRelease,...build}=manifest,{release:_workerRelease,...workerBuild}=worker;void _appRelease;void _workerRelease;
   const request=Object.freeze({...input,archives:Object.freeze([...input.archives]),distribution:Object.freeze({...input.distribution,manifest:build,fileWorker:Object.freeze({...input.distribution.fileWorker,manifest:workerBuild})}),configuration:Object.freeze({source:JSON.stringify(recipe),expected})});
   const index=(await indexCapture(request,ports,signal)).forRecoveryTools(),capture=(input.capture as {forRecoveryTools:()=>ReturnType<Awaited<ReturnType<ReturnType<typeof import('./period-closing168-recovery.ts').createPeriodClosing168RecoveryCapture>>>['forRecoveryTools']>}).forRecoveryTools();
   async function publish(value:Readonly<{path:string;ciphertext:Readonly<{byteSize:number;sha256:string}>;plaintext:Readonly<{byteSize:number;sha256:string}>}>){
    signal.throwIfAborted();require(!ports.attempt.view().reviewRequired);const artifactId=randomUUID(),artifact=await ports.attempt.publish({artifactId,purpose:'manifest',...value.ciphertext,retainUntil:request.retainUntil},value.path,ports.vault,signal);
    require(artifact.key===`recovery/${binding.pointId}/artifacts/${artifactId}.age`&&artifact.byteSize===value.ciphertext.byteSize&&artifact.sha256===value.ciphertext.sha256&&artifact.retainUntil===request.retainUntil);return Object.freeze({artifact,plaintext:value.plaintext});
   }
   const data=Object.freeze({index:Object.freeze({binding:index.binding,artifact:index.artifact,plaintext:index.plaintext}),database:await publish(capture.bundle.database),metadata:await publish(capture.bundle.encryptedInventory),observation:await publish(capture.sealedObservation)}),common={workspace:request.workspace,recipient:request.recipient,retainUntil:request.retainUntil};
   const application=(await distributionCapture({...request.distribution,...common},ports,signal)).forRecoveryTools(),configuration=(await configurationCapture({...request.configuration,...common},ports,signal)).forRecoveryTools();
   const bytes=Buffer.from(JSON.stringify({profile:'crest.private-period-closing168-recovery-point.v1',binding,referenceDirectoryId:expected.referenceDirectoryId,data,application,configuration,normalRecoveryAdmission:false,completeBackup:false})+'\n');require(bytes.length<=1048576);let sealed;
   try{sealed=(await encrypt({...common,bytes},signal)).forRecoveryTools();}finally{bytes.fill(0);}
   const artifact=await publish(sealed);await unlink(sealed.path);signal.throwIfAborted();require(!ports.attempt.view().reviewRequired);
   const receipt=Object.freeze({profile:'crest.period-closing168-recovery-point-receipt.v1' as const,binding,referenceDirectoryId:expected.referenceDirectoryId,...artifact,normalRecoveryAdmission:false as const,completeBackup:false as const});return Object.freeze({forRecoveryTools:()=>receipt,toJSON():never{throw Error('PERIOD_CLOSING_RECOVERY_POINT_PRIVATE');}});
  }catch{throw Error('PERIOD_CLOSING_RECOVERY_POINT_REQUIRED');}
 };
}

type Receipt=ReturnType<Awaited<ReturnType<ReturnType<typeof createPeriodClosing168RecoveryPointCapture>>>['forRecoveryTools']>;
type PreparedData=Awaited<ReturnType<ReturnType<typeof createPeriodClosing168DataRestore>>>;
type ReleaseFile=Awaited<ReturnType<ReturnType<typeof createRecoveryReleaseArchiveRestore>>>;
type PreparedRelease=Readonly<{manifest:unknown;sourceArchive:ReleaseFile;imageArchive:ReleaseFile}>;
const recovered=new WeakMap<object,Readonly<{directory:string;data:PreparedData;configurationPath:string;configuration:ReturnType<typeof readRecoveryConfiguration>;releaseFiles:readonly string[];application:PreparedRelease;fileWorker:PreparedRelease}>>();
export function verifiedPeriodClosing168RecoveryPoint(value:unknown){const result=value&&typeof value==='object'?recovered.get(value):undefined;require(result);return result;}
export function createPeriodClosing168RecoveryPointRestore(launch:RecoveryCaptureLauncher){
 const restore=createRecoveryArtifactRestore(launch),releaseRestore=createRecoveryReleaseArchiveRestore(launch),dataRestore=createPeriodClosing168DataRestore(launch);
 return async(input:Readonly<{receipt:Receipt;workspace:string;identityFile:string}>,vault:Parameters<ReturnType<typeof createRecoveryArtifactRestore>>[1],external:AbortSignal)=>{
  const signal=AbortSignal.any([external,AbortSignal.timeout(3600000)]);let directory:string|undefined,workspace:string|undefined,complete=false,stage='receipt';
  try{
   signal.throwIfAborted();const raw=exactRow(input.receipt,['profile','binding','referenceDirectoryId','artifact','plaintext','normalRecoveryAdmission','completeBackup']),binding=closingOriginalBinding(raw.binding),expected=settingsBinding(binding,raw.referenceDirectoryId),artifact=closingOriginalArtifact(raw.artifact,binding.pointId),plaintext=closingOriginalPlaintext(raw.plaintext,1048576),identityFile=input.identityFile;workspace=input.workspace;
   require(raw.profile==='crest.period-closing168-recovery-point-receipt.v1'&&raw.normalRecoveryAdmission===false&&raw.completeBackup===false&&isAbsolute(workspace)&&isAbsolute(identityFile));const info=await lstat(workspace);require(info.isDirectory()&&!info.isSymbolicLink()&&await realpath(workspace)===resolve(workspace)&&(process.platform!=='linux'||((info.mode&0o077)===0&&info.uid===process.getuid!())));directory=await mkdtemp(join(workspace,'cp-'));const destination=directory,used=new Set([artifact.key]);
   function claim(value:unknown){const artifact=closingOriginalArtifact(value,binding.pointId);require(!used.has(artifact.key));used.add(artifact.key);return artifact;}
   async function json(artifact:Parameters<typeof restore>[0]['artifact'],plaintext:Readonly<{byteSize:number;sha256:string}>){const file=(await restore({kind:'metadata',artifact,plaintext,workspace:destination,identityFile},vault,signal)).forRecoveryTools();const bytes=await readFile(file.path);try{require(bytes.length===plaintext.byteSize&&sha(bytes)===plaintext.sha256);const text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return {path:file.path,value:row(parseRecoveryJson(text))};}finally{bytes.fill(0);}}
   stage='root';const point=exactRow((await json(artifact,plaintext)).value,['profile','binding','referenceDirectoryId','data','application','configuration','normalRecoveryAdmission','completeBackup']);require(point.profile==='crest.private-period-closing168-recovery-point.v1'&&point.normalRecoveryAdmission===false&&point.completeBackup===false&&isDeepStrictEqual(closingOriginalBinding(point.binding),binding)&&point.referenceDirectoryId===expected.referenceDirectoryId);
   stage='component-records';const app=exactRow(point.application,['profile','pointId','release','manifest','manifestPlaintext','configurationIncluded','offlineKeyCustodyVerified','applicationLoaded','completeBackup']),configuration=exactRow(point.configuration,['profile','pointId','binding','artifact','plaintext','externalMaterialAvailabilityVerified','applicationStarted','completeBackup']);
   require(app.profile==='crest.verified-release-distribution.v1'&&app.pointId===binding.pointId&&app.configurationIncluded===false&&app.offlineKeyCustodyVerified===false&&app.applicationLoaded===false&&app.completeBackup===false&&configuration.profile==='crest.verified-configuration-archive.v1'&&configuration.pointId===binding.pointId&&isDeepStrictEqual(configuration.binding,expected)&&configuration.externalMaterialAvailabilityVerified===false&&configuration.applicationStarted===false&&configuration.completeBackup===false);
   stage='configuration';const appFile=await json(claim(app.manifest),closingOriginalPlaintext(app.manifestPlaintext,1048576)),configFile=await json(claim(configuration.artifact),closingOriginalPlaintext(configuration.plaintext,262144));const configurationRecipe=readRecoveryConfiguration(JSON.stringify(configFile.value),expected);
   stage='release-manifest';const application=exactRow(appFile.value,['profile','pointId','release','buildManifest','archives','fileWorker','configurationIncluded','offlineKeyCustodyVerified','applicationLoaded','completeBackup']),build=readRecoveryReleaseManifest(application.buildManifest);
   require(application.profile==='crest.private-release-distribution.v2'&&application.pointId===binding.pointId&&application.configurationIncluded===false&&application.offlineKeyCustodyVerified===false&&application.applicationLoaded===false&&application.completeBackup===false&&isDeepStrictEqual(application.release,app.release)&&isDeepStrictEqual(build.release,app.release)&&build.release.appReleaseId===binding.appReleaseId&&build.release.migrationRegistrySha256===binding.baseMigrationRegistrySha256&&build.release.sourceSchemaVersion===167&&Array.isArray(application.archives)&&application.archives.length===2);
   stage='archive-claims';const archives=application.archives.map(readRecoveryReleaseArchive);for(const [index,archive]of archives.entries()){const declared=index===0?build.sourceArchive:build.imageArchive;require(archive.kind===(index===0?'source':'image')&&isDeepStrictEqual(archive.release,build.release)&&archive.byteSize===declared.byteSize&&archive.sha256===declared.sha256);}
   const worker=readRecoveryFileWorkerIndex(application.fileWorker,build);for(const archive of [...archives,...worker.archives])for(const part of archive.parts){require(part.artifact.key.startsWith(`recovery/${binding.pointId}/artifacts/`)&&!used.has(part.artifact.key));used.add(part.artifact.key);}
   stage='data-claims';const protectedKeys=new Set(used),data=exactRow(point.data,['index','database','metadata','observation']),index=exactRow(data.index,['binding','artifact','plaintext']);require(isDeepStrictEqual(closingOriginalBinding(index.binding),binding));
   // These descriptors are checked again by data preparation. Claim identities
   // across components now, including database artifacts above the file limit.
   for(const value of [index,data.database,data.metadata,data.observation]){const item=row(value),candidate=row(item.artifact);require(typeof candidate.key==='string'&&!used.has(candidate.key));used.add(candidate.key);}
   stage='release-bytes';const releaseFiles:string[]=[],releaseCapabilities:ReleaseFile[]=[];for(const archive of [...archives,...worker.archives]){const authenticated=await releaseRestore({archive,workspace:destination,identityFile},vault,signal);releaseCapabilities.push(authenticated);releaseFiles.push(authenticated.forRecoveryTools().path);}
   stage='data-bytes';const prepared=await dataRestore({index:{binding,artifact:index.artifact,plaintext:index.plaintext,workspace:destination,identityFile},database:data.database,metadata:data.metadata,observation:data.observation} as Parameters<typeof dataRestore>[0],vault,signal);
   stage='final';require(!verifiedPeriodClosing168PreparedData(prepared).artifactKeys.some(key=>protectedKeys.has(key)));signal.throwIfAborted();
   require(releaseCapabilities[0]&&releaseCapabilities[1]&&releaseCapabilities[2]&&releaseCapabilities[3]);const appPrepared=Object.freeze({manifest:Object.freeze(Object.fromEntries(Object.entries(build).filter(([key])=>key!=='release'))),sourceArchive:releaseCapabilities[0],imageArchive:releaseCapabilities[1]}),workerPrepared=Object.freeze({manifest:Object.freeze(Object.fromEntries(Object.entries(worker.manifest).filter(([key])=>key!=='release'))),sourceArchive:releaseCapabilities[2],imageArchive:releaseCapabilities[3]});
   const evidence=Object.freeze({profile:'crest.prepared-period-closing168-recovery-point.v1' as const,applicationArchivesAuthenticated:true as const,workerArchivesAuthenticated:true as const,configurationRecipeAuthenticated:true as const,dataAuthenticated:true as const,externalMaterialAvailable:false as const,applicationLoaded:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const}),result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_RECOVERY_POINT_PRIVATE');}});recovered.set(result,Object.freeze({directory:destination,data:prepared,configurationPath:configFile.path,configuration:configurationRecipe,releaseFiles:Object.freeze(releaseFiles),application:appPrepared,fileWorker:workerPrepared}));complete=true;return result;
  }catch(error){
   const nested=error instanceof Error?error.cause as {stage?:unknown;sourceFrames?:unknown}:undefined;
   // eslint-disable-next-line preserve-caught-error -- Private archive errors are reduced to fixed stages and module locations.
   throw Error('PERIOD_CLOSING_RECOVERY_POINT_RESTORE_REQUIRED',{cause:{stage,nestedStage:['receipt','controls','index','inventory','database','objects'].includes(String(nested?.stage))?nested?.stage:null,sourceFrames:[...String(error instanceof Error?error.stack:'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])})).concat(Array.isArray(nested?.sourceFrames)?nested.sourceFrames.filter(v=>v&&typeof v==='object'&&typeof v.module==='string'&&/^[a-z][a-z0-9-]+$/.test(v.module)&&Number.isSafeInteger(v.line)).map(v=>({module:v.module,line:v.line})):[])}});
  }finally{if(!complete&&directory&&workspace&&dirname(resolve(directory))===resolve(workspace)&&basename(directory).startsWith('cp-'))await rm(directory,{recursive:true,force:true}).catch(()=>{});}
 };
}
