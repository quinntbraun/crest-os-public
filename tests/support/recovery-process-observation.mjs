// Diagnostic metadata only: never retain arguments, environment or output bytes.
const signals=new Set(['SIGTERM','SIGKILL','SIGABRT','SIGSEGV','SIGINT']);
const codes=new Set(['ENOENT','EACCES','EPERM','EMFILE','ENFILE','ENOMEM','ETIMEDOUT','EAGAIN']);
export function recoveryProcessDescriptor(command,args){
 if(typeof command!=='string'||!Array.isArray(args)||!args.every(a=>typeof a==='string'))return null;
 const name=command.replaceAll('\\','/').split('/').at(-1);
 const tool=name==='age'||name==='age.exe'?'age':(name==='docker'||name==='docker.exe')&&['run','exec'].includes(args[0])&&args.includes('pg_dump')?'pg_dump':null;
 if(!tool)return null;
 return Object.freeze({tool,phase:args.includes('--version')?'version':tool==='pg_dump'?'dump':args.includes('--encrypt')?'encrypt':args.includes('--decrypt')?'decrypt':'other'});
}
export function observeRecoveryProcess(child,descriptor,emit){
 const started=Date.now();let stdoutBytes=0,stderrBytes=0,errorCode=null;
 const count=(current,chunk)=>Math.min(1073741824,current+(typeof chunk==='string'?Buffer.byteLength(chunk):chunk?.byteLength??0));
 child.stdout?.on('data',chunk=>{stdoutBytes=count(stdoutBytes,chunk);});
 child.stderr?.on('data',chunk=>{stderrBytes=count(stderrBytes,chunk);});
 child.on('error',error=>{errorCode=codes.has(error?.code)?error.code:'OTHER';});
 child.once('close',(code,signal)=>emit(Object.freeze({profile:'crest.synthetic-recovery-process.v1',tool:descriptor.tool,phase:descriptor.phase,state:'closed',elapsedMs:Math.min(86400000,Math.max(0,Date.now()-started)),stdoutBytes,stderrBytes,exitCode:Number.isInteger(code)&&code>=-255&&code<=255?code:null,signal:signal===null?null:signals.has(signal)?signal:'OTHER',errorCode})));
}
