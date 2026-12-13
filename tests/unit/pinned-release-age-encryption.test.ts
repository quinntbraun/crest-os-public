import {resolve} from 'node:path';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const stat=vi.hoisted(()=>vi.fn());
vi.mock('node:fs/promises',async original=>({...await original<typeof import('node:fs/promises')>(),lstat:stat}));
import {createPinnedRecoveryReleaseAgeEncryption,createPinnedRecoveryReleaseFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
function linux(){vi.stubGlobal('process',new Proxy(process,{get(target,name){if(name==='platform')return'linux';if(name==='getuid')return()=>1234;return Reflect.get(target,name,target);}}));stat.mockResolvedValue({isFile:()=>true,mode:0o100755,uid:1234});}
it('uses the same executable ownership checks for age-only and existing database-tool encryption',async()=>{
 linux();expect(typeof await createPinnedRecoveryReleaseAgeEncryption(resolve('.local/age'))).toBe('function');expect(stat).toHaveBeenCalledTimes(1);stat.mockClear();
 expect(typeof await createPinnedRecoveryReleaseFileEncryption({age:resolve('.local/age'),pgDump:resolve('.local/pg_dump')})).toBe('function');expect(stat).toHaveBeenCalledTimes(2);
});
it('permits a nonwritable root-owned executable',async()=>{linux();stat.mockResolvedValue({isFile:()=>true,mode:0o100755,uid:0});expect(typeof await createPinnedRecoveryReleaseAgeEncryption(resolve('.local/age'))).toBe('function');});
it.each(['relative','not-file','no-execute','group-write','other-write','foreign-owner','unsupported-platform'])('refuses %s before creating an encryption process',async kind=>{
 linux();let path=resolve('.local/age');if(kind==='relative')path='age';if(kind==='not-file')stat.mockResolvedValue({isFile:()=>false,mode:0o100755,uid:1234});if(kind==='no-execute')stat.mockResolvedValue({isFile:()=>true,mode:0o100644,uid:1234});if(kind==='group-write')stat.mockResolvedValue({isFile:()=>true,mode:0o100775,uid:1234});if(kind==='other-write')stat.mockResolvedValue({isFile:()=>true,mode:0o100757,uid:1234});if(kind==='foreign-owner')stat.mockResolvedValue({isFile:()=>true,mode:0o100755,uid:4567});if(kind==='unsupported-platform')vi.stubGlobal('process',new Proxy(process,{get(target,name){if(name==='platform')return'darwin';return Reflect.get(target,name,target);}}));
 await expect(createPinnedRecoveryReleaseAgeEncryption(path)).rejects.toThrow('RECOVERY_DATABASE_CAPTURE_REVIEW_REQUIRED');
});
