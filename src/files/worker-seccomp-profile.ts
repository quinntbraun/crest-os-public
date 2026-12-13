import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import profile from '../../release/third-party/crest-worker-seccomp-v1.json' with {type:'json'};

export const workerSeccompProfileVersion='crest.file-worker-seccomp.v1';
export const workerSeccompProfileText=JSON.stringify(profile);
export const workerSeccompProfileSha256='079053d9cbd2628f4cf00cbeafd66a7efa57a70906764aecf35091cac2b09091';
export const workerSeccompMarkerErrno=131;
if(createHash('sha256').update(workerSeccompProfileText).digest('hex')!==workerSeccompProfileSha256)throw Error('WORKER_SECCOMP_PROFILE_REQUIRED');

// Docker reports the applied JSON, not the operator's temporary profile filename.
// The trusted dispatcher checks the entire pinned policy before sending bytes.
export function workerSecurityOptionsMatch(value:unknown){
 if(!Array.isArray(value)||value.length!==2||!value.includes('no-new-privileges'))return false;
 const applied=value.find(item=>typeof item==='string'&&item.startsWith('seccomp='));if(typeof applied!=='string')return false;
 try{return isDeepStrictEqual(JSON.parse(applied.slice(8)),profile);}catch{return false;}
}
// Linux getpriority(0) cannot naturally return this reserved policy verdict.
// This proves the extra restriction, not the complete filter; the dispatcher
// separately verifies the complete policy and the worker checks all kernel limits.
export function workerSeccompMarkerObserved(error:unknown){
 if(!(error instanceof Error)||!('code' in error)||error.code!=='ERR_SYSTEM_ERROR'||!('info' in error)||!error.info||typeof error.info!=='object')return false;
 const info=error.info as Record<string,unknown>;return info.errno===-workerSeccompMarkerErrno&&info.syscall==='uv_os_getpriority';
}
