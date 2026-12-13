import {spawn} from 'node:child_process';
import {isAbsolute,basename} from 'node:path';
import {withStagedRuntimeProfile,RuntimeProfileStagingError} from './runtime-profile-staging.ts';

// Only the existing compiled app or bounded import worker can be selected.
// The caller must enforce release/provider admission before entering this tool.
export async function runStagedRuntimeProcess(sourceFile:string,entryFile:string,signal:AbortSignal){
 const flag=basename(entryFile)==='main.mjs'?'--production-config':basename(entryFile)==='contact-import-worker.mjs'?'--production-contact-import-worker':null;
 if(!isAbsolute(entryFile)||flag===null)throw new RuntimeProfileStagingError();
 return withStagedRuntimeProfile(sourceFile,async(privateFile,abort)=>{
  abort.throwIfAborted();
  const child=spawn(process.execPath,[entryFile,flag,privateFile],{stdio:'inherit',windowsHide:true,shell:false});
  let failed=false,closed=false,timer:ReturnType<typeof setTimeout>|undefined;
  const stop=()=>{
   if(closed||timer)return;
   child.kill('SIGTERM');timer=setTimeout(()=>{if(!closed)child.kill('SIGKILL');},15000);timer.unref();
  };
  const exit=new Promise<Readonly<{code:number|null;signal:NodeJS.Signals|null}>>(resolve=>{
   child.once('error',()=>{failed=true;});
   child.once('close',(code,signal)=>{closed=true;resolve({code,signal});});
  });
  abort.addEventListener('abort',stop,{once:true});if(abort.aborted)stop();
  try{
   const result=await exit;
   if(failed||abort.aborted||result.code!==0||result.signal!==null)throw new RuntimeProfileStagingError();
   return Object.freeze({profile:'crest.runtime-process-exit.v1' as const,exitCode:0 as const});
  }finally{abort.removeEventListener('abort',stop);clearTimeout(timer);}
 },signal);
}
