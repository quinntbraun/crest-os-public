import 'server-only';
import {constants} from 'node:fs';
import {lstat,open,mkdir,rm,realpath} from 'node:fs/promises';
import type {FileHandle} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {verifiedPeriodClosing168RecoveryConfiguration} from './period-closing-recovery-configuration.ts';
import {verifiedPeriodClosing168RecoveryExclusion} from './period-closing-recovery-exclusion.ts';
import {verifiedPeriodClosing168TargetFence} from './recovery-restored-fence.ts';
import {readPrivateToolText} from './private-tool-files.ts';
import {freshRecoverySessionKeyProfile} from './recovery-session-key-profile.ts';
type Prepared=Readonly<{configuration:unknown;exclusion:unknown;incidentId:string;pointId:string;profilePath:string;profileSha256:string}>;
const preparations=new WeakMap<object,Prepared>(),hash=(text:string)=>createHash('sha256').update(text).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_SESSION_KEYS_REQUIRED');}
export function verifiedPeriodClosing168SessionKeys(value:unknown){const result=value&&typeof value==='object'?preparations.get(value):undefined;require(result);return result;}
// Private new profile only. Database URLs, archive/provider keys and original
// profile remain unchanged. No role/login, runtime activation or lease is issued.
export async function preparePeriodClosing168SessionKeys(input:Readonly<{configuration:unknown;exclusion:unknown}>,signal:AbortSignal){
 let root:FileHandle|undefined,child:string|undefined,childOwned=false,complete=false;
 try{
  signal.throwIfAborted();require(process.platform==='linux');const {configuration,exclusion}=input,saved=verifiedPeriodClosing168RecoveryConfiguration(configuration),joined=verifiedPeriodClosing168RecoveryExclusion(exclusion),target=verifiedPeriodClosing168TargetFence(joined.targetFence);
  require(saved.pointId===joined.pointId&&saved.pointId===target.comparison.pointId&&saved.businessId===target.comparison.businessId);
  const parent=dirname(saved.profilePath),before=await lstat(parent);require(before.isDirectory()&&!before.isSymbolicLink()&&(before.mode&0o077)===0&&before.uid===process.getuid!()&&await realpath(parent)===resolve(parent));root=await open(parent,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);const opened=await root.stat();require(opened.dev===before.dev&&opened.ino===before.ino);
  const original=await readPrivateToolText(saved.profilePath,65537,signal);require(hash(original)===saved.profileSha256);const profile=freshRecoverySessionKeyProfile(original.endsWith('\n')?original.slice(0,-1):original)+'\n';signal.throwIfAborted();
  const name='session-'+randomUUID(),anchor='/proc/self/fd/'+root.fd;child=join(anchor,name);await mkdir(child,{mode:0o700});childOwned=true;await root.sync();const file=await open(join(child,'production-profile.json'),'wx',0o600);try{await file.writeFile(profile);await file.sync();}finally{await file.close();}const directory=await open(child,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{await directory.sync();}finally{await directory.close();}await root.sync();
  const after=await lstat(parent);require(after.dev===opened.dev&&after.ino===opened.ino&&(after.mode&0o077)===0&&after.uid===process.getuid!());require(hash(await readPrivateToolText(saved.profilePath,65537,signal))===saved.profileSha256);signal.throwIfAborted();const profilePath=join(parent,name,'production-profile.json'),profileSha256=hash(profile);require(hash(await readPrivateToolText(profilePath,65536,signal))===profileSha256);
  const evidence=Object.freeze({profile:'crest.held-period-closing168-session-keys.v1' as const,authenticatedPointAndExclusionBound:true as const,freshLoginKeyPrepared:true as const,freshActiveSessionKeyPrepared:true as const,retainedDecryptionKeysPreserved:true as const,originalConfigurationUnchanged:true as const,linuxFileAndDirectoryFlush:true as const,databaseCredentialsRotated:false as const,providerSessionsRevoked:false as const,liveStateLeaseHeld:false as const,independentCustodyVerified:false as const,applicationStarted:false as const,normalRecoveryAdmitted:false as const,reopenAuthorized:false as const});
  const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_SESSION_KEYS_PRIVATE');}});preparations.set(result,Object.freeze({configuration,exclusion,incidentId:joined.incidentId,pointId:joined.pointId,profilePath,profileSha256}));complete=true;return result;
 }catch{throw Error('PERIOD_CLOSING_SESSION_KEYS_REQUIRED');}finally{if(!complete&&childOwned&&child)await rm(child,{recursive:true,force:true}).catch(()=>{});await root?.close();}
}
