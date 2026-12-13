// An operator-selected provider secret becomes an owned, private runtime file.
// Existing profile parsers and release admission remain authoritative.
import {constants} from 'node:fs';
import {mkdtemp,lstat,open,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readPrivateToolText} from './private-tool-files.ts';

export class RuntimeProfileStagingError extends Error{
 constructor(){super('RUNTIME_PROFILE_STAGING_REVIEW_REQUIRED');this.name='RuntimeProfileStagingError';}
}
export async function withStagedRuntimeProfile<T>(sourceFile:string,run:(privateFile:string,signal:AbortSignal)=>Promise<T>,signal:AbortSignal):Promise<T>{
 let directory:string|undefined,path:string|undefined,created=false,bytes:Buffer|undefined;
 const require=(value:unknown)=>{if(!value)throw new RuntimeProfileStagingError();};
 async function cleanup(){
  bytes?.fill(0);
  try{if(created&&path)await unlink(path);if(directory)await rmdir(directory);}
  catch{throw new RuntimeProfileStagingError();}
 }
 try{
  require(process.platform==='linux'&&process.getuid!()!==0&&typeof run==='function');signal.throwIfAborted();
  // The provider mount may be root-owned/readable. Only this bounded input read
  // omits the caller-ownership check; symlinks and unstable files still refuse.
  const text=await readPrivateToolText(sourceFile,65536,signal,false);
  directory=await mkdtemp(join(tmpdir(),'crest-runtime-profile-'));
  const info=await lstat(directory);require(info.isDirectory()&&!info.isSymbolicLink()&&info.uid===process.getuid!()&&(info.mode&0o077)===0);
  path=join(directory,'profile.json');bytes=Buffer.from(text,'utf8');
  const file=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);created=true;
  try{await file.writeFile(bytes);await file.sync();}finally{bytes.fill(0);bytes=undefined;await file.close();}
  const parent=await open(directory,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{await parent.sync();}finally{await parent.close();}
  signal.throwIfAborted();require(await readPrivateToolText(path,65536,signal)===text);
  // The callback owns its process lifecycle and must settle before the private
  // profile is removed. No subprocess, environment variable or log is created.
  return await run(path,signal);
 }catch{throw new RuntimeProfileStagingError();}
 finally{await cleanup();}
}
