import {periodClosing168OriginalContext} from './period-closing168-recovery.ts';
import {verifiedPeriodClosing168RetainedArchive} from './recovery-retained-archive.ts';
import {periodClosing168IndexedArchives} from './recovery-retained-archive.ts';
import {createPeriodClosing168OriginalIndexRestore,verifiedPeriodClosing168OriginalIndex} from './period-closing-original-index.ts';
import {verifiedOwnerMoneyPrivateCapture} from './owner-money-private-source.ts';
import {verifiedOwnerMoneyRetainedArchive} from './recovery-retained-archive.ts';
import {verifiedOwnerOpeningPrivateCapture} from './owner-opening-private-source.ts';
import {verifiedOwnerOpeningRetainedArchive} from './recovery-retained-archive.ts';
import {verifiedOwnerFundingPrivateCapture} from './owner-funding-private-source.ts';
// Held-cohort file preparation only. No normal recovery/reopen admission.
import {lstat,mkdtemp,realpath,rm} from 'node:fs/promises';
import {isAbsolute,join,dirname,basename,resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {verifiedOwnerCustodyPrivateCapture} from './owner-custody-private-source.ts';
import {verifiedOwnerCustodyRetainedArchive,verifiedOwnerFundingRetainedArchive} from './recovery-retained-archive.ts';
import {createRecoveryArtifactRestore,createPinnedRecoveryArtifactRestore} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import type {PreparedRecoveryObject} from './recovery-run-restore.ts';
import type {createRecoveryVault} from './recovery-vault.ts';

type Prepared=Readonly<{binding:Readonly<{pointId:string;businessId:string}>;objects:readonly PreparedRecoveryObject[]}>;
const prepared=new WeakMap<object,Readonly<{kind:Kind;value:Prepared}>>();
type Kind='ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerMoney'|'periodClosing168';
export function verifiedOwnerCustodyPreparedObjects(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result&&result.kind==='ownerCustody');return result.value;}
export function verifiedOwnerFundingPreparedObjects(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result&&result.kind==='ownerFunding');return result.value;}
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_OBJECT_RESTORE_REVIEW_REQUIRED');}

export function createOwnerCustodyObjectRestore(launch:RecoveryCaptureLauncher){
 return makeOwnerCustodyObjectRestore(createRecoveryArtifactRestore(launch),'ownerCustody');
}
export async function createPinnedOwnerCustodyObjectRestore(tools:Readonly<{pgDump:string;age:string}>){return makeOwnerCustodyObjectRestore(await createPinnedRecoveryArtifactRestore(tools),'ownerCustody');}
export function createOwnerFundingObjectRestore(launch:RecoveryCaptureLauncher){return makeOwnerCustodyObjectRestore(createRecoveryArtifactRestore(launch),'ownerFunding');}
export async function createPinnedOwnerFundingObjectRestore(tools:Readonly<{pgDump:string;age:string}>){return makeOwnerCustodyObjectRestore(await createPinnedRecoveryArtifactRestore(tools),'ownerFunding');}
function makeOwnerCustodyObjectRestore(restore:ReturnType<typeof createRecoveryArtifactRestore>,kind:Kind){
 const verifyCapture=kind==='periodClosing168'?verifiedClosingCapture:kind==='ownerMoney'?verifiedOwnerMoneyPrivateCapture:kind==='ownerOpening'?verifiedOwnerOpeningPrivateCapture:kind==='ownerFunding'?verifiedOwnerFundingPrivateCapture:verifiedOwnerCustodyPrivateCapture,verifyArchive=kind==='periodClosing168'?verifiedPeriodClosing168RetainedArchive:kind==='ownerMoney'?verifiedOwnerMoneyRetainedArchive:kind==='ownerOpening'?verifiedOwnerOpeningRetainedArchive:kind==='ownerFunding'?verifiedOwnerFundingRetainedArchive:verifiedOwnerCustodyRetainedArchive,prefix=kind==='periodClosing168'?'pc-':kind==='ownerMoney'?'money-recovered-':kind==='ownerOpening'?'opening-recovered-':kind==='ownerFunding'?'funding-recovered-':'custody-recovered-';
 return async(input:Readonly<{capture:unknown;archives:readonly unknown[];workspace:string;identityFile:string}>,vault:Pick<ReturnType<typeof createRecoveryVault>,'retrieveEncryptedFile'>,external:AbortSignal)=>{
  let directory:string|undefined,complete=false,stage='input';const workspace=input.workspace,signal=AbortSignal.any([external,AbortSignal.timeout(3600000)]);
  try{
   signal.throwIfAborted();const capture=input.capture,source=verifyCapture(capture),archives=[...input.archives].map(verifyArchive),identityFile=input.identityFile;
   const first=archives[0];require(first&&archives.length===3&&new Set(archives.map(archive=>archive.domain)).size===3&&archives.every(archive=>archive.capture===capture&&archive.snapshotId===source.snapshotId&&archive.pointId===first.pointId));
   const expected=new Map(source.originals.objects.map(object=>[object.domain+':'+object.key,object])),seen=new Set<string>(),files=[];
   for(const archive of archives)for(const entry of archive.entries){
    signal.throwIfAborted();const key=archive.domain+':'+entry.source.key,known=expected.get(key);require(!seen.has(key));seen.add(key);require(seen.size<=100000);
    if(entry.retention==='published'){require(known&&isDeepStrictEqual(known,entry.publishedSource)&&known.sha256===entry.source.sha256&&known.byteSize===entry.source.byteSize);expected.delete(key);}
    else require(entry.retention==='quarantine'&&!known&&entry.publishedSource===null);
    files.push(Object.freeze({domain:archive.domain,key:entry.source.key,byteSize:entry.source.byteSize,sha256:entry.source.sha256,contentType:known?.contentType??'application/octet-stream',retention:entry.retention,artifact:entry.artifact}));
   }
   stage='workspace';require(expected.size===0&&isAbsolute(workspace)&&isAbsolute(identityFile));const info=await lstat(workspace);require(info.isDirectory()&&!info.isSymbolicLink()&&(process.platform!=='linux'||((info.mode&0o077)===0&&info.uid===process.getuid!())));require(await realpath(workspace)===resolve(workspace));
   stage='directory';directory=await mkdtemp(join(workspace,prefix));const objects:PreparedRecoveryObject[]=[];
   stage='decrypt';for(const file of files){signal.throwIfAborted();const result=(await restore({kind:file.retention==='published'?'original':'quarantine',artifact:file.artifact,plaintext:{byteSize:file.byteSize,sha256:file.sha256},workspace:directory,identityFile},vault,signal)).forRecoveryTools();require(result.authenticated&&result.byteSize===file.byteSize&&result.sha256===file.sha256);objects.push(Object.freeze({path:result.path,domain:file.domain,key:file.key,byteSize:file.byteSize,sha256:file.sha256,retention:file.retention==='published'?'published':'quarantine',contentType:file.contentType}));}
   signal.throwIfAborted();const binding=Object.freeze({pointId:first.pointId,businessId:source.businessId}),evidence=Object.freeze({profile:kind==='periodClosing168'?'crest.held-period-closing168-prepared-objects.v1' as const:kind==='ownerMoney'?'crest.held-owner-money-prepared-objects.v1' as const:kind==='ownerOpening'?'crest.held-opening-prepared-objects.v1' as const:kind==='ownerFunding'?'crest.held-funding-prepared-objects.v1' as const:'crest.held-custody-prepared-objects.v1' as const,pointId:binding.pointId,objectCount:objects.length,publishedCount:objects.filter(object=>object.retention==='published').length,quarantineCount:objects.filter(object=>object.retention==='quarantine').length,authenticatedFilesVerified:true as const,normalRecoveryAdmitted:false as const,restoreArtifactAuthorizationVerified:false as const,runtimeActivated:false as const,completeBackup:false as const});
   const envelope=Object.freeze({forRecoveryTools:()=>evidence,toJSON(){throw Error(kind==='periodClosing168'?'PERIOD_CLOSING_OBJECT_RESTORE_PRIVATE':'CUSTODY_OBJECT_RESTORE_PRIVATE');}});prepared.set(envelope,Object.freeze({kind,value:Object.freeze({binding,objects:Object.freeze(objects)})}));complete=true;return envelope;
  }catch(error){
   // eslint-disable-next-line preserve-caught-error -- Private original errors retain fixed stages and module locations only.
   throw Error(kind==='periodClosing168'?'PERIOD_CLOSING_OBJECT_RESTORE_REQUIRED':kind==='ownerMoney'?'OWNER_MONEY_OBJECT_RESTORE_REVIEW_REQUIRED':kind==='ownerOpening'?'OPENING_OBJECT_RESTORE_REVIEW_REQUIRED':kind==='ownerFunding'?'FUNDING_OBJECT_RESTORE_REVIEW_REQUIRED':'CUSTODY_OBJECT_RESTORE_REVIEW_REQUIRED',{cause:{stage,sourceFrames:[...String(error instanceof Error?error.stack:'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}))}});}
  finally{if(directory&&!complete&&dirname(directory)===resolve(workspace)&&basename(directory).startsWith(prefix))await rm(directory,{recursive:true,force:true}).catch(()=>{});}
 };
}

export function createOwnerOpeningObjectRestore(launch:RecoveryCaptureLauncher){return makeOwnerCustodyObjectRestore(createRecoveryArtifactRestore(launch),'ownerOpening');}
export async function createPinnedOwnerOpeningObjectRestore(tools:Readonly<{pgDump:string;age:string}>){return makeOwnerCustodyObjectRestore(await createPinnedRecoveryArtifactRestore(tools),'ownerOpening');}
export function verifiedOwnerOpeningPreparedObjects(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result&&result.kind==='ownerOpening');return result.value;}

export function createOwnerMoneyObjectRestore(launch:RecoveryCaptureLauncher){return makeOwnerCustodyObjectRestore(createRecoveryArtifactRestore(launch),'ownerMoney');}
export function verifiedOwnerMoneyPreparedObjects(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result&&result.kind==='ownerMoney');return result.value;}

function verifiedClosingCapture(value:unknown){const capture=periodClosing168OriginalContext(value);if(capture)return capture;const {root}=verifiedPeriodClosing168OriginalIndex(value);return Object.freeze({businessId:root.binding.businessId,snapshotId:root.binding.snapshotId,originals:root.originals});}
export function createPeriodClosing168ObjectRestore(launch:RecoveryCaptureLauncher){return makeOwnerCustodyObjectRestore(createRecoveryArtifactRestore(launch),'periodClosing168');}
export function verifiedPeriodClosing168PreparedObjects(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result&&result.kind==='periodClosing168');return result.value;}
export function createPeriodClosing168ColdObjectRestore(launch:RecoveryCaptureLauncher){
 const index=createPeriodClosing168OriginalIndexRestore(launch),restore=createPeriodClosing168ObjectRestore(launch);
 return async(input:Parameters<ReturnType<typeof createPeriodClosing168OriginalIndexRestore>>[0],vault:Pick<ReturnType<typeof createRecoveryVault>,'retrieveEncryptedFile'>,signal:AbortSignal)=>{
  const request=Object.freeze({...input}),capture=await index(request,vault,signal),archives=periodClosing168IndexedArchives(capture);return await restore({capture,archives,workspace:request.workspace,identityFile:request.identityFile},vault,signal);
 };
}
