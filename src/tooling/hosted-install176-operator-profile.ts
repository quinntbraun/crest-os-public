import 'server-only';
import {isAbsolute} from 'node:path';
import {parseEvidenceJson} from '../security/provider-evidence-json.ts';
import {hostedInstall176BaselineArguments} from './hosted-install176-baseline-command.ts';
import {readPrivateToolText} from './private-tool-files.ts';

export class HostedInstall176OperatorProfileError extends Error{
 constructor(){super('HOSTED_INSTALL176_OPERATOR_PROFILE_REQUIRED');this.name='HostedInstall176OperatorProfileError';}
}
function require(value:unknown):asserts value{if(!value)throw new HostedInstall176OperatorProfileError();}
function exact(value:unknown,keys:readonly string[]):asserts value is Record<string,unknown>{
 require(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...keys].sort().join(','));
}
function text(value:unknown,maximum=4096):asserts value is string{require(typeof value==='string'&&value.length>0&&value.length<=maximum&&!/[\p{Cc}]/u.test(value));}
function path(value:unknown):asserts value is string{text(value);require(isAbsolute(value)&&(process.platform!=='win32'||/^[a-z]:[\\/]/i.test(value)));}
function key(value:unknown):asserts value is string{text(value,512);require(value.length>=16&&!/\s/u.test(value));}
function sha(value:unknown):asserts value is string{require(typeof value==='string'&&/^[a-f0-9]{64}$/.test(value));}

export type HostedInstall176OperatorProfile=Readonly<{
 release:ReturnType<typeof hostedInstall176BaselineArguments>;
 target:Readonly<{projectId:string;connectionString:string;rootCertificate:string;targetSha256:string}>;
 backup:Readonly<{region:string;bucket:string;writer:Readonly<{accessKeyId:string;secretAccessKey:string}>;reader:Readonly<{accessKeyId:string;secretAccessKey:string}>;recipient:string;retainUntil:string;ageExecutable:string}>;
}>;

// Credentials remain in a bounded owner-private file, never command arguments,
// a web request, a published recipe or a serializable result.
export function parseHostedInstall176OperatorProfile(source:string){
 try{
  require(typeof source==='string'&&Buffer.byteLength(source,'utf8')<=65536);
  const value=parseEvidenceJson(source,true);exact(value,['schemaVersion','release','target','backup']);require(value.schemaVersion===1);
  const release=value.release;exact(release,['sourceCommit','testedCommit','mainRun','recoveryRun','expenseRun','commercialRun','artifactId','artifactPath','sourceWorkspace','outputRoot']);
  const names=[['source-commit','sourceCommit'],['tested-commit','testedCommit'],['main-run','mainRun'],['recovery-run','recoveryRun'],['expense-run','expenseRun'],['commercial-run','commercialRun'],['artifact-id','artifactId'],['artifact-path','artifactPath'],['source-workspace','sourceWorkspace'],['output-root','outputRoot']] as const;
  for(const name of ['mainRun','recoveryRun','expenseRun','commercialRun','artifactId'])require(typeof release[name]==='number'&&Number.isSafeInteger(release[name])&&Number(release[name])>0);
  for(const name of ['sourceCommit','testedCommit','artifactPath','sourceWorkspace','outputRoot'])text(release[name]);
  for(const name of ['artifactPath','sourceWorkspace','outputRoot'])path(release[name]);
  const acceptedRelease=hostedInstall176BaselineArguments(names.flatMap(([flag,name])=>['--'+flag,String(release[name])]));
  const target=value.target;exact(target,['projectId','connectionString','rootCertificate','targetSha256']);
  require(typeof target.projectId==='string'&&/^[a-z0-9]{20}$/.test(target.projectId));text(target.connectionString,8192);path(target.rootCertificate);sha(target.targetSha256);
  const connection=new URL(target.connectionString);
  require(['postgres:','postgresql:'].includes(connection.protocol)&&!connection.search&&!connection.hash&&connection.pathname==='/postgres'&&(connection.port===''||connection.port==='5432')&&/^aws-[0-9]+-[a-z]{2}-[a-z]+-[0-9]+\.pooler\.supabase\.com$/.test(connection.hostname)&&decodeURIComponent(connection.username)==='postgres.'+target.projectId);
  const password=decodeURIComponent(connection.password);require(password.length>0&&password.length<=4096&&!password.includes('\0'));
  const backup=value.backup;exact(backup,['region','bucket','writerAccessKeyId','writerSecretAccessKey','readerAccessKeyId','readerSecretAccessKey','recipient','retainUntil','ageExecutable']);
  require(typeof backup.region==='string'&&/^[a-z]{2}-[a-z]+-[0-9]{3}$/.test(backup.region)&&typeof backup.bucket==='string'&&/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(backup.bucket));
  for(const name of ['writerAccessKeyId','writerSecretAccessKey','readerAccessKeyId','readerSecretAccessKey'])key(backup[name]);
  require(backup.writerAccessKeyId!==backup.readerAccessKeyId&&typeof backup.recipient==='string'&&/^age1[a-z0-9]{58}$/.test(backup.recipient));
  require(typeof backup.retainUntil==='string'&&Number.isFinite(Date.parse(backup.retainUntil))&&new Date(backup.retainUntil).toISOString()===backup.retainUntil);path(backup.ageExecutable);
  const profile:HostedInstall176OperatorProfile=Object.freeze({release:acceptedRelease,target:Object.freeze({projectId:target.projectId,connectionString:target.connectionString,rootCertificate:target.rootCertificate,targetSha256:target.targetSha256}),backup:Object.freeze({region:backup.region,bucket:backup.bucket,writer:Object.freeze({accessKeyId:backup.writerAccessKeyId as string,secretAccessKey:backup.writerSecretAccessKey as string}),reader:Object.freeze({accessKeyId:backup.readerAccessKeyId as string,secretAccessKey:backup.readerSecretAccessKey as string}),recipient:backup.recipient,retainUntil:backup.retainUntil,ageExecutable:backup.ageExecutable})});
  return Object.freeze({forOperator:()=>profile,toJSON():never{throw new HostedInstall176OperatorProfileError();}});
 }catch{throw new HostedInstall176OperatorProfileError();}
}
export async function readHostedInstall176OperatorProfile(path:string,signal:AbortSignal){
 try{return parseHostedInstall176OperatorProfile(await readPrivateToolText(path,65536,signal));}
 catch{throw new HostedInstall176OperatorProfileError();}
}
