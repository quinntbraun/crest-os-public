import {it,expect,vi} from 'vitest';
import {resolve} from 'node:path';
import {lstat,open} from 'node:fs/promises';
vi.mock('server-only',()=>({}));
vi.mock('node:fs/promises',async original=>({...await original<typeof import('node:fs/promises')>(),lstat:vi.fn(),open:vi.fn()}));
import {readConfigurationFile} from '../../src/server/production-configuration.ts';

it('refuses identity substitution and mid-read changes, erases partial private bytes and closes the handle',async()=>{
 const info={dev:1,ino:2,size:4,mtimeMs:3,ctimeMs:4,mode:0o600,isFile:()=>true,isSymbolicLink:()=>false};
 for(const change of ['opened-identity','modified-content','named-link','close-failure']){
  vi.mocked(lstat).mockReset();vi.mocked(open).mockReset();let copied:Buffer|undefined;
  vi.mocked(lstat).mockResolvedValueOnce(info as never).mockResolvedValueOnce({...info,...change==='named-link'?{isSymbolicLink:()=>true}:{}} as never);
  const stat=vi.fn().mockResolvedValueOnce({...info,...change==='opened-identity'?{ino:7}:{}}).mockResolvedValueOnce({...info,...change==='modified-content'?{mtimeMs:8}:{}});
  const close=change==='close-failure'?vi.fn().mockRejectedValue(Error('private filesystem detail')):vi.fn().mockResolvedValue(undefined);
  const read=vi.fn(async(buffer:Buffer,offset:number,length:number,position:number)=>{if(position===0){copied=buffer;buffer.fill(42);return {bytesRead:4};}return {bytesRead:0};});
  vi.mocked(open).mockResolvedValue({stat,read,close} as never);
  await expect(readConfigurationFile(resolve('private-profile.json'),64,true)).rejects.toMatchObject({name:'ProductionConfigurationError',message:'PRODUCTION_CONFIGURATION_REQUIRED'});
  expect(close).toHaveBeenCalledOnce();if(change==='opened-identity')expect(read).not.toHaveBeenCalled();else expect(copied).toEqual(Buffer.alloc(4));
 }
});
