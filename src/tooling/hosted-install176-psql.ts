import 'server-only';
import pg from 'pg';
import {execFile} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {open} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {createSecureContext} from 'node:tls';
import {assertHostedInstall176ExecutionSource} from './hosted-install176-execution-source.ts';
import {verifiedHostedInstall176Baseline} from './hosted-install176-baseline.ts';
import {verifiedRetainedHostedInstall176Baseline} from './hosted-install176-retention.ts';
import {runManagedInstallPreparationCommand} from './managed-install-preparation-command.ts';
import {managedInstallPsqlArguments} from './managed-install-script.ts';
import {openRecoveryReleaseFile} from './recovery-release-files.ts';
import {readPrivateToolText} from './private-tool-files.ts';

export class HostedInstall176PsqlError extends Error{constructor(){super('HOSTED_INSTALL176_PSQL_REVIEW_REQUIRED');this.name='HostedInstall176PsqlError';}}
function require(value:unknown):asserts value{if(!value)throw new HostedInstall176PsqlError();}
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');

// Produces its SQL from the genuine pinned archives; it never accepts caller
// SQL, shell text or a serialized preparation receipt. Engine owns dispatch.
export async function prepareHostedInstall176Psql(input:Readonly<{client:pg.Client;baselineProof:unknown;retainedProof:unknown;targetSha256:string;rootCertificate:string|null}>,signal:AbortSignal){
 try{
  require(input&&Object.keys(input).sort().join(',')==='baselineProof,client,retainedProof,rootCertificate,targetSha256'&&input.client instanceof pg.Client&&/^[a-f0-9]{64}$/.test(input.targetSha256));const request=Object.freeze({...input});await assertHostedInstall176ExecutionSource(request.client,request.baselineProof,signal);
  const baseline=verifiedHostedInstall176Baseline(request.baselineProof),retained=verifiedRetainedHostedInstall176Baseline(request.retainedProof);require(retained.baselineManifestSha256===baseline.baselineManifestSha256&&retained.historyRowsSha256===baseline.historyRowsSha256);
  const parameters=request.client as unknown as Record<string,unknown>;require(typeof parameters.host==='string'&&parameters.host.length>0&&parameters.host.length<=253&&!/[\s\p{Cc}]/u.test(parameters.host)&&Number.isSafeInteger(parameters.port)&&Number(parameters.port)>0&&Number(parameters.port)<=65535&&typeof parameters.database==='string'&&/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(parameters.database)&&typeof parameters.user==='string'&&/^[a-zA-Z_][a-zA-Z0-9_.-]{0,127}$/.test(parameters.user)&&typeof parameters.password==='string'&&parameters.password.length>0&&parameters.password.length<=4096&&!parameters.password.includes('\0'));
  const target=Object.freeze({host:parameters.host,port:String(parameters.port),database:parameters.database,user:parameters.user,password:parameters.password}),secure=request.rootCertificate!==null;let certificate:string|undefined;
  if(secure){require(isAbsolute(request.rootCertificate!));certificate=await readPrivateToolText(request.rootCertificate,65536,signal,false);require(certificate.includes('-----BEGIN CERTIFICATE-----')&&!certificate.includes('PRIVATE KEY'));createSecureContext({ca:certificate});const ssl=parameters.ssl;require(ssl&&typeof ssl==='object'&&'ca'in ssl&&'rejectUnauthorized'in ssl&&ssl.rejectUnauthorized===true&&(typeof ssl.ca==='string'||ssl.ca instanceof Uint8Array)&&Buffer.from(ssl.ca).equals(Buffer.from(certificate)));}
  else require(process.env.CREST_ENV==='test'&&parameters.ssl===false);
  const prepared=await runManagedInstallPreparationCommand(['--release-manifest',join(baseline.directory,'release-manifest.json'),'--release-sha256',baseline.releaseManifestSha256,'--baseline-manifest',join(baseline.directory,'baseline-manifest.json'),'--baseline-sha256',baseline.baselineManifestSha256,'--application-archive',join(baseline.directory,'application.dump'),'--history-archive',join(baseline.directory,'history.dump'),'--database',target.database,'--output-root',baseline.directory],signal);
  require(prepared.database===target.database&&prepared.releaseManifestSha256===baseline.releaseManifestSha256&&prepared.baselineManifestSha256===baseline.baselineManifestSha256&&/^supabase\/postgres:17\.11\.0\.006@sha256:[a-f0-9]{64}$/.test(prepared.toolImage));const path=join(prepared.directory,'prepared-install.sql');
  const mount:string[]=[];if(certificate!==undefined){const root=join(prepared.directory,'root-certificate.pem'),file=await open(root,'wx',0o644);try{await file.writeFile(certificate);await file.sync();}finally{await file.close();}require(!root.includes(','));mount.push('--mount','type=bind,source='+root+',target=/root-certificate.pem,readonly');}
  let submitted=false;
  return Object.freeze({directory:prepared.directory,database:target.database,scriptSha256:prepared.scriptSha256,async dispatch(binding:Readonly<{database:string;scriptSha256:string;targetSha256:string}>,active:AbortSignal){
   let source:Awaited<ReturnType<typeof openRecoveryReleaseFile>>|undefined;
   try{
    require(!submitted&&binding&&Object.keys(binding).sort().join(',')==='database,scriptSha256,targetSha256'&&binding.database===target.database&&binding.scriptSha256===prepared.scriptSha256&&binding.targetSha256===request.targetSha256);active.throwIfAborted();source=await openRecoveryReleaseFile(path);require(source.byteSize===prepared.scriptByteSize&&source.byteSize<=67108864);const chunks:Buffer[]=[];let count=0;for await(const chunk of source.stream(active)){count+=chunk.length;require(count<=prepared.scriptByteSize);chunks.push(chunk);}await source.verifyUnchanged();await source.close();source=undefined;const bytes=Buffer.concat(chunks),text=bytes.toString('utf8');require(count===prepared.scriptByteSize&&hash(bytes)===prepared.scriptSha256&&Buffer.from(text).equals(bytes));active.throwIfAborted();
    const environment:NodeJS.ProcessEnv={NODE_ENV:'production',PGPASSWORD:target.password,PGSSLMODE:secure?'verify-full':'disable',PGCONNECT_TIMEOUT:'5',...(secure?{PGSSLROOTCERT:'/root-certificate.pem'}:{})};for(const name of ['PATH','SystemRoot','WINDIR','DOCKER_HOST','DOCKER_CONTEXT','DOCKER_CONFIG','USERPROFILE','HOME','TMP','TEMP'])if(process.env[name])environment[name]=process.env[name];
    const name='crest-install-execute-'+randomUUID(),host=process.platform==='win32'&&process.env.CREST_ENV==='test'?'host.docker.internal':target.host,args=['run','--pull=never','--rm','--interactive','--name',name,'--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=64','--memory=512m','--cpus=1','--tmpfs=/tmp:rw,noexec,nosuid,size=16m',...(process.platform==='win32'?[]:['--network','host']),...mount,'--env','PGPASSWORD','--env','PGSSLMODE','--env','PGCONNECT_TIMEOUT',...(secure?['--env','PGSSLROOTCERT']:[]),prepared.toolImage,'psql',...managedInstallPsqlArguments,'--host',host,'--port',target.port,'--username',target.user,'--dbname',target.database];
    submitted=true;try{await new Promise<void>((ok,no)=>{const child=execFile('docker',args,{env:environment,encoding:'utf8',windowsHide:true,timeout:780000,maxBuffer:4194304,signal:active},error=>error?no(new HostedInstall176PsqlError()):ok());child.stdin?.on('error',()=>{});child.stdin?.end(bytes);});}finally{bytes.fill(0);await new Promise<void>(done=>{execFile('docker',['rm','--force',name],{env:environment,encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:65536},()=>done());});}
    active.throwIfAborted();return Object.freeze({commitAcknowledged:true as const,scriptSha256:prepared.scriptSha256});
   }catch{throw new HostedInstall176PsqlError();}finally{await source?.close().catch(()=>{});}
  },productionReady:false,toJSON():never{throw new HostedInstall176PsqlError();}});
 }catch{throw new HostedInstall176PsqlError();}
}
