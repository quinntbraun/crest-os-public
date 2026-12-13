// Private, portable installer inputs. This ZIP conveys no release authority.
import {createHash,randomUUID} from 'node:crypto';
import {open,lstat,realpath,unlink} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {Zip,ZipPassThrough} from 'fflate';
import {openRecoveryReleaseFile} from './recovery-release-files.ts';

export class HostedInstall176EnvelopeError extends Error{constructor(){super('HOSTED_INSTALL176_ENVELOPE_REVIEW_REQUIRED');this.name='HostedInstall176EnvelopeError';}}
function require(value:unknown):asserts value{if(!value)throw new HostedInstall176EnvelopeError();}
export async function writeHostedInstall176SourceEnvelope(input:Readonly<{directory:string;artifactPath:string;artifactExpected:Readonly<{byteSize:number;sha256:string}>;releaseManifest:Uint8Array;baselineManifest:Uint8Array;softwareAdmission:Uint8Array}>,signal:AbortSignal){
 let file:Awaited<ReturnType<typeof open>>|undefined,source:Awaited<ReturnType<typeof openRecoveryReleaseFile>>|undefined,path:string|undefined,complete=false;
 const queued:Uint8Array[]=[];let queuedBytes=0,finished=false,failed=false,byteSize=0;const digest=createHash('sha256');
 const zip=new Zip((error,bytes,final)=>{if(error){failed=true;return;}queuedBytes+=bytes.byteLength;if(queuedBytes>4194304){failed=true;return;}queued.push(bytes);if(final)finished=true;});
 try{
  require(input&&Object.keys(input).sort().join(',')==='artifactExpected,artifactPath,baselineManifest,directory,releaseManifest,softwareAdmission'&&isAbsolute(input.directory)&&isAbsolute(input.artifactPath));
  const expected=Object.freeze({...input.artifactExpected});require(Object.keys(expected).sort().join(',')==='byteSize,sha256'&&Number.isSafeInteger(expected.byteSize)&&expected.byteSize>0&&expected.byteSize<=536870912&&/^[a-f0-9]{64}$/.test(expected.sha256));
  const metadata=[['release-manifest.json',input.releaseManifest],['baseline-manifest.json',input.baselineManifest],['software-admission.json',input.softwareAdmission]] as const;
  for(const[,bytes]of metadata)require(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=1048576);
  const owned=metadata.map(([name,bytes])=>[name,Buffer.from(bytes)] as const);signal.throwIfAborted();const directory=await realpath(input.directory),stat=await lstat(directory);require(stat.isDirectory()&&(process.platform!=='linux'||stat.uid===process.getuid!()&&(stat.mode&0o077)===0));
  source=await openRecoveryReleaseFile(input.artifactPath);require(source.byteSize===expected.byteSize);path=join(directory,'installer-source-'+randomUUID()+'.zip');file=await open(path,'wx',0o600);
  async function flush(){require(!failed);signal.throwIfAborted();for(const bytes of queued){byteSize+=bytes.byteLength;require(byteSize<=expected.byteSize+3153920);digest.update(bytes);let offset=0;while(offset<bytes.byteLength){signal.throwIfAborted();const result=await file!.write(bytes,offset,bytes.byteLength-offset);require(result.bytesWritten>0);offset+=result.bytesWritten;}}queued.length=0;queuedBytes=0;}
  const add=(name:string)=>{const part=new ZipPassThrough(name);part.mtime=new Date('2000-01-01T00:00:00Z');zip.add(part);return part;};
  for(const[name,bytes]of owned){const part=add(name);part.push(bytes,true);await flush();}
  const artifact=add('accepted-candidate.zip'),artifactHash=createHash('sha256');let readBytes=0;
  for await(const bytes of source.stream(signal)){signal.throwIfAborted();readBytes+=bytes.byteLength;require(readBytes<=expected.byteSize);artifactHash.update(bytes);artifact.push(bytes);await flush();}
  require(readBytes===expected.byteSize&&artifactHash.digest('hex')===expected.sha256);await source.verifyUnchanged();artifact.push(new Uint8Array(),true);await flush();zip.end();await flush();require(finished&&!failed);signal.throwIfAborted();await file.sync();await file.close();file=undefined;
  if(process.platform==='linux'){const parent=await open(directory,'r');try{await parent.sync();}finally{await parent.close();}}
  signal.throwIfAborted();complete=true;return Object.freeze({path,byteSize,sha256:digest.digest('hex')});
 }catch{throw new HostedInstall176EnvelopeError();}
 finally{zip.terminate();await source?.close().catch(()=>{});await file?.close().catch(()=>{});if(path&&!complete)await unlink(path).catch(()=>{});}
}
