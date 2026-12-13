import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,it} from 'vitest';
import {openRecoveryReleaseFile} from '../../src/tooling/recovery-release-files.ts';
async function fixture(work:(file:Awaited<ReturnType<typeof openRecoveryReleaseFile>>,path:string)=>Promise<void>){const root=await mkdtemp(join(tmpdir(),'crest-release-range-')),path=join(root,'fictional.bin');await writeFile(path,Buffer.from('0123456789'));const file=await openRecoveryReleaseFile(path);try{await work(file,path);}finally{await file.close();await unlink(path);await rmdir(root);}}
it('reads bounded metadata and still hashes the same full immutable file stream',()=>fixture(async file=>{expect((await file.readRange(2,4,new AbortController().signal)).toString()).toBe('2345');const chunks=[];for await(const bytes of file.stream(new AbortController().signal))chunks.push(bytes);expect(Buffer.concat(chunks).toString()).toBe('0123456789');await file.verifyUnchanged();}));
it.each([[-1,1],[0,0],[0,1048577],[9,2],[0.5,1],[0,1.5]])('refuses invalid offset/length %s/%s',(offset,length)=>fixture(async file=>{await expect(file.readRange(offset,length,new AbortController().signal)).rejects.toThrow('RECOVERY_RELEASE_FILE_REVIEW_REQUIRED');}));
it('refuses reads after closing and honors cancellation',()=>fixture(async file=>{const controller=new AbortController();controller.abort();await expect(file.readRange(0,1,controller.signal)).rejects.toThrow();await file.close();await expect(file.readRange(0,1,new AbortController().signal)).rejects.toThrow('RECOVERY_RELEASE_FILE_REVIEW_REQUIRED');}));
it('detects an altered file after metadata was read',()=>fixture(async(file,path)=>{await file.readRange(0,2,new AbortController().signal);await writeFile(path,'changed bytes');await expect(file.verifyUnchanged()).rejects.toThrow('RECOVERY_RELEASE_FILE_REVIEW_REQUIRED');}));
