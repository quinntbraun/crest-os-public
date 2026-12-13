// Offline preparation; no database connection, retained-intent write or SQL execution.
import {constants} from 'node:fs';
import {open,lstat,mkdtemp,readFile,realpath,unlink} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {isAbsolute,resolve,join} from 'node:path';
import {prepareManagedInstall176,ManagedInstallPreparationError} from './managed-install-preparation.ts';

function require(value:unknown):asserts value{if(!value)throw new ManagedInstallPreparationError();}
const fields=['release-manifest','release-sha256','baseline-manifest','baseline-sha256','application-archive','history-archive','database','output-root'] as const;
export function managedInstallPreparationArguments(args:readonly string[]){
 try{
  require(Array.isArray(args)&&args.length===fields.length*2);const values:Record<string,string>={};
  for(let i=0;i<args.length;i+=2){const key=args[i]?.slice(2),value=args[i+1];require(args[i]?.startsWith('--')&&fields.some(field=>field===key)&&key&&!Object.hasOwn(values,key)&&typeof value==='string'&&value.length>0&&value.length<=4096&&!value.includes('\0'));values[key]=value;}
  require(Object.keys(values).length===fields.length&&/^[a-f0-9]{64}$/.test(values['release-sha256']!)&&/^[a-f0-9]{64}$/.test(values['baseline-sha256']!)&&/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(values.database!));
  for(const key of ['release-manifest','baseline-manifest','application-archive','history-archive','output-root'])require(isAbsolute(values[key]!));return Object.freeze(values);
 }catch{throw new ManagedInstallPreparationError();}
}
async function boundedFile(path:string,maximum:number){
 const file=await open(path,constants.O_RDONLY|(process.platform==='linux'?constants.O_NOFOLLOW:0));
 try{const stat=await file.stat();require(stat.isFile()&&stat.size>0&&stat.size<=maximum);const bytes=await file.readFile();require(bytes.length===stat.size);return bytes;}finally{await file.close();}
}
async function privateWrite(path:string,bytes:Uint8Array){const file=await open(path,'wx',0o600);try{await file.writeFile(bytes);await file.sync();}finally{await file.close();}}

export async function runManagedInstallPreparationCommand(args:readonly string[],signal:AbortSignal){
 let directory:string|undefined;const temporaryFiles:string[]=[];
 try{
  const values=managedInstallPreparationArguments(args);signal.throwIfAborted();
  const root=await realpath(values['output-root']!);require((await lstat(root)).isDirectory()&&!root.includes(','));
  const [releaseManifest,baselineManifest,applicationArchive,historyArchive]=await Promise.all([boundedFile(values['release-manifest']!,1048576),boundedFile(values['baseline-manifest']!,1048576),boundedFile(values['application-archive']!,67108864),boundedFile(values['history-archive']!,67108864)]);
  const pins=JSON.parse(await readFile(new URL('../../release/toolchain.json',import.meta.url),'utf8')) as {testDatabaseImage:unknown};require(typeof pins.testDatabaseImage==='string'&&/^supabase\/postgres:17\.11\.0\.006@sha256:[a-f0-9]{64}$/.test(pins.testDatabaseImage));
  const image=pins.testDatabaseImage;directory=await mkdtemp(join(root,'crest-install-preparation-'));const working=directory;
  const tool=async(archive:Uint8Array,args:readonly string[],selection?:string)=>{
   signal.throwIfAborted();const name='crest-install-prepare-'+randomUUID(),mount:string[]=[];
   if(selection!==undefined){const path=join(working,randomUUID()+'.list');await privateWrite(path,Buffer.from(selection));temporaryFiles.push(path);mount.push('--mount','type=bind,source='+path+',target=/selection.txt,readonly');}
   try{return await new Promise<string>((ok,no)=>{
    const child=execFile('docker',['run','--pull=never','--rm','--interactive','--name',name,'--network=none','--read-only','--cap-drop=ALL',...(process.platform==='linux'?['--user',process.getuid!()+':'+process.getgid!()]:[]),'--security-opt=no-new-privileges','--pids-limit=64','--memory=512m','--cpus=1','--tmpfs=/tmp:rw,noexec,nosuid,size=16m',...mount,image,'pg_restore',...args],{encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:67108864,signal},(error,out)=>error?no(new ManagedInstallPreparationError()):ok(out));
    child.stdin?.on('error',()=>{});child.stdin?.end(archive);
   });}finally{await new Promise<void>(done=>{execFile('docker',['rm','--force',name],{encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:65536},()=>done());});}
  };
  const prepared=await prepareManagedInstall176({releaseManifest,releaseManifestSha256:values['release-sha256']!,baselineManifest,baselineManifestSha256:values['baseline-sha256']!,applicationArchive,historyArchive,database:values.database!},{list:(archive)=>tool(archive,['--list']),render:(archive,kind,selection)=>tool(archive,['--file=-','--use-list=/selection.txt',...(kind==='history'?['--no-owner','--no-privileges']:kind==='application'?['--no-privileges']:[])],selection)},signal);
  signal.throwIfAborted();await privateWrite(join(working,'prepared-install.sql'),Buffer.from(prepared.script));
  const receipt=Object.freeze({profile:prepared.profile,sourceCommit:prepared.sourceCommit,sourceContentSha256:prepared.sourceContentSha256,releaseManifestSha256:prepared.releaseManifestSha256,baselineManifestSha256:prepared.baselineManifestSha256,migrationRegistrySha256:prepared.migrationRegistrySha256,scriptSha256:prepared.sha256,scriptByteSize:Buffer.byteLength(prepared.script),installerRole:prepared.installerRole,database:values.database!,toolImage:image,emptyData:prepared.emptyData,productionReady:false,releaseAccepted:false,executionAuthorized:false});
  signal.throwIfAborted();await privateWrite(join(working,'preparation.json'),Buffer.from(JSON.stringify(receipt)+'\n'));
  if(process.platform==='linux'){const parent=await open(working,'r');try{await parent.sync();}finally{await parent.close();}}
  return Object.freeze({directory:resolve(working),...receipt});
 }catch{throw new ManagedInstallPreparationError();}
 finally{for(const path of temporaryFiles)await unlink(path).catch(()=>{});}
}
