import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {workerSeccompProfileText,workerSecurityOptionsMatch,workerSeccompMarkerObserved} from '../../src/files/worker-seccomp-profile';
it('preserves the pinned upstream policy while removing just the priority query allow rule',()=>{
 const bytes=readFileSync(new URL('../../release/third-party/moby-seccomp-default-v0.2.1.json',import.meta.url));expect(createHash('sha256').update(bytes).digest('hex')).toBe('536529b665dd0972c37bfb569f5d4ac8a53592e7b00752bc39ff063ca9864c74');
 const base=JSON.parse(bytes.toString()),actual=JSON.parse(workerSeccompProfileText),{syscalls,...policy}=actual,{syscalls:original,...baseline}=base;expect(policy).toEqual(baseline);expect(policy.defaultAction).toBe('SCMP_ACT_ERRNO');
 expect(syscalls.at(-1)).toEqual({names:['getpriority'],action:'SCMP_ACT_ERRNO',errnoRet:131});expect(syscalls.slice(0,-1)).toEqual(original.map((rule:{names:string[]})=>({...rule,names:rule.names.filter(name=>name!=='getpriority')})).filter((rule:{names:string[]})=>rule.names.length));
 expect(syscalls.filter((rule:{names:string[];action:string})=>rule.action==='SCMP_ACT_ALLOW').every((rule:{names:string[]})=>!rule.names.includes('getpriority'))).toBe(true);
});
it('requires the full inspected pinned policy even if another profile spoofs its marker',()=>{
 const good=['no-new-privileges','seccomp='+workerSeccompProfileText];expect(workerSecurityOptionsMatch(good)).toBe(true);expect(workerSecurityOptionsMatch([...good].reverse())).toBe(true);
 const weaker={defaultAction:'SCMP_ACT_ALLOW',syscalls:[{names:['getpriority'],action:'SCMP_ACT_ERRNO',errnoRet:131}]};
 for(const value of [null,[],['no-new-privileges'],['no-new-privileges','seccomp=unconfined'],['no-new-privileges','seccomp=/other.json'],['no-new-privileges','seccomp='+JSON.stringify(weaker)],[...good,'seccomp=unconfined'],[good[1],good[1]]])expect(workerSecurityOptionsMatch(value)).toBe(false);
});
it('accepts only the observed Linux priority-query denial and refuses ordinary syscall errors',()=>{
 const marker=()=>Object.assign(new Error('redacted'),{code:'ERR_SYSTEM_ERROR',info:{errno:-131,syscall:'uv_os_getpriority'}});expect(workerSeccompMarkerObserved(marker())).toBe(true);
 for(const error of [null,new Error('denied'),{code:'ERR_SYSTEM_ERROR',info:{errno:-131,syscall:'uv_os_getpriority'}},Object.assign(marker(),{code:'EPERM'}),Object.assign(marker(),{info:{errno:-1,syscall:'uv_os_getpriority'}}),Object.assign(marker(),{info:{errno:-131,syscall:'uv_os_setpriority'}})])expect(workerSeccompMarkerObserved(error)).toBe(false);
});
