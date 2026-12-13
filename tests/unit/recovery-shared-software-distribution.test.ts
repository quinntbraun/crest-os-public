import {mkdtemp,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const witness=vi.hoisted(()=>({verify:vi.fn(async(value:unknown)=>value)}));
vi.mock('../../src/tooling/recovery-shared-software-protection.ts',()=>({createRecoverySharedSoftwareProtection:()=>witness}));
import {sharedSoftwareFixture} from '../support/shared-software-fixture.ts';
import {createRecoverySharedSoftwareDistribution} from '../../src/tooling/recovery-shared-software-distribution.ts';
import type {RecoverySoftwareDistributionPorts} from '../../src/tooling/recovery-shared-software-distribution.ts';
import type {createRecoveryReleaseDistribution} from '../../src/tooling/recovery-release-distribution.ts';
import type {S3Client} from '@aws-sdk/client-s3';
import {signRecoverySharedSoftware} from '../../src/tooling/recovery-shared-software-reference.ts';
type Legacy=ReturnType<typeof createRecoveryReleaseDistribution>;
async function fixture(){
 const f=sharedSoftwareFixture(),directory=await mkdtemp(join(tmpdir(),'crest-synthetic-shared-software-')),target=join(directory,'software-'+f.scope.softwareId+'.json');
 let pointId=f.originPointId,artifacts:unknown[]=[],reviewRequired=false;
 const view=()=>({header:{formatVersion:1,pointId,businessId:f.scope.businessId,startedAt:new Date().toISOString(),...f.scope.release},artifacts,reviewRequired,completeBackup:false});
 const lease=vi.fn(async()=>{}),ports={attempt:{view},vault:{},assertLease:lease} as unknown as RecoverySoftwareDistributionPorts;
 const legacy=vi.fn(async(input:Parameters<Legacy>[0])=>{
  const copies=f.artifacts.map(item=>({...item,key:item.key.replace(f.originPointId,pointId),retainUntil:input.retainUntil}));
  artifacts=copies.map(artifact=>({reservation:{artifactId:artifact.key.split('/').at(-1)!.slice(0,-4),purpose:'application'},state:'verified',artifact}));
  const value={...f.distribution,pointId,manifest:copies[4]!};return{forRecoveryTools:()=>value,toJSON():never{throw Error();}};
 }) as unknown as Legacy & ReturnType<typeof vi.fn>;
 const config={businessId:f.scope.businessId,referenceDirectoryId:f.scope.referenceDirectoryId,registryDirectory:directory,privateKey:f.keys.privateKey,publicKey:f.keys.publicKey,client:{} as S3Client,bucket:'synthetic-bucket'};
 const input={manifest:f.input.buildManifest,sourcePath:'/synthetic/source.tar',imagePath:'/synthetic/image.tar',workspace:directory,recipient:f.input.recipient,retainUntil:new Date(Date.now()+7*86400000).toISOString(),partByteSize:1048576,fileWorker:{manifest:f.input.workerManifest,sourcePath:'/synthetic/worker-source.tar',imagePath:'/synthetic/worker-image.tar'}} as Parameters<Legacy>[0];
 witness.verify.mockReset();witness.verify.mockImplementation(async value=>value);
 return{...f,directory,target,input,ports,lease,legacy,config,run:createRecoverySharedSoftwareDistribution(legacy,config),next(){pointId=randomUUID();artifacts=[];return pointId;},uncertain(){reviewRequired=true;},async seed(){await writeFile(target,JSON.stringify(f.record)+'\n',{mode:0o600});},async close(){await rm(directory,{recursive:true,force:true});}};
}
it('publishes once and reuses the signed software after a process restart for 30 distinct points',async()=>{
 const f=await fixture();try{
  const first=(await f.run(f.input,f.ports,new AbortController().signal)).forRecoveryTools();expect(first.profile).toBe('crest.shared-release-reference.v1');expect(f.legacy).toHaveBeenCalledTimes(1);
  const stored=await readFile(f.target,'utf8');
  for(let n=0;n<30;n++){const point=f.next(),restarted=createRecoverySharedSoftwareDistribution(f.legacy,f.config),result=(await restarted(f.input,f.ports,new AbortController().signal)).forRecoveryTools();expect(result.pointId).toBe(point);expect(result.completeBackup).toBe(false);}
  expect(f.legacy).toHaveBeenCalledTimes(1);expect(witness.verify).toHaveBeenCalledTimes(31);expect(await readFile(f.target,'utf8')).toBe(stored);expect((await readdir(f.directory)).length).toBe(1);
 }finally{await f.close();}
});
it('refuses corrupt signed registry state without publishing replacement software',async()=>{
 const f=await fixture();try{await f.seed();const changed={...f.record,signature:'A'.repeat(86)+'=='};await writeFile(f.target,JSON.stringify(changed));await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow('RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED');expect(f.legacy).not.toHaveBeenCalled();expect(witness.verify).not.toHaveBeenCalled();}finally{await f.close();}
});
it('refuses a lost immutable-version witness without publishing or replacing the registry',async()=>{
 const f=await fixture();try{await f.seed();const before=await readFile(f.target,'utf8');witness.verify.mockRejectedValueOnce(Error('synthetic missing version'));await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();expect(f.legacy).not.toHaveBeenCalled();expect(await readFile(f.target,'utf8')).toBe(before);}finally{await f.close();}
});
it('does not save a registry when a fresh upload is uncertain',async()=>{
 const f=await fixture();try{f.legacy.mockImplementationOnce(async()=>{f.uncertain();throw Error('synthetic uncertain upload');});await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();expect(await readdir(f.directory)).toEqual([]);}finally{await f.close();}
});
it('refuses a lost business lease before writing registry state',async()=>{
 const f=await fixture();try{f.lease.mockRejectedValueOnce(Error('synthetic lease lost'));await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();expect(f.legacy).not.toHaveBeenCalled();expect(await readdir(f.directory)).toEqual([]);}finally{await f.close();}
});
it('refuses cancelled work before publishing or reading the registry',async()=>{
 const f=await fixture();try{const c=new AbortController();c.abort();await expect(f.run(f.input,f.ports,c.signal)).rejects.toThrow();expect(f.legacy).not.toHaveBeenCalled();expect(f.lease).not.toHaveBeenCalled();expect(await readdir(f.directory)).toEqual([]);}finally{await f.close();}
});
it('copies software afresh when the signed protection cannot cover a later point instead of editing old receipts',async()=>{
 const f=await fixture();try{
  const retainUntil=new Date(Date.now()+40*86400000).toISOString(),artifacts=f.artifacts.map(item=>({...item,retainUntil})),distribution={...f.distribution,manifest:artifacts[4]!},record=signRecoverySharedSoftware({scope:f.scope,originPointId:f.originPointId,artifacts,distribution},f.keys.privateKey);await writeFile(f.target,JSON.stringify(record),{mode:0o600});
  const point=f.next(),input={...f.input,retainUntil:new Date(Date.now()+100*86400000).toISOString()},result=(await f.run(input,f.ports,new AbortController().signal)).forRecoveryTools();expect(f.legacy).toHaveBeenCalledTimes(1);expect(result.profile).toBe('crest.shared-release-reference.v1');if(result.profile==='crest.shared-release-reference.v1'){expect(result.software.originPointId).toBe(point);expect(result.software.artifacts.every(item=>Date.parse(item.retainUntil)>=Date.now()+400*86400000)).toBe(true);}expect(record.artifacts.every(item=>item.retainUntil===retainUntil)).toBe(true);
 }finally{await f.close();}
});
it('refuses lease loss after a verified upload before saving the registry',async()=>{
 const f=await fixture();try{f.lease.mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error('synthetic late lease loss'));await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();expect(f.legacy).toHaveBeenCalledTimes(1);expect(await readdir(f.directory)).toEqual([]);}finally{await f.close();}
});
it('serializes calls without allowing a second caller to reset the active guard',async()=>{
 const f=await fixture();try{await f.seed();let release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve;});witness.verify.mockImplementationOnce(async value=>{await blocked;return value;});const active=f.run(f.input,f.ports,new AbortController().signal);await vi.waitFor(()=>expect(witness.verify).toHaveBeenCalledTimes(1));await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();await expect(f.run(f.input,f.ports,new AbortController().signal)).rejects.toThrow();release();await active;expect(f.legacy).not.toHaveBeenCalled();expect(witness.verify).toHaveBeenCalledTimes(1);}finally{await f.close();}
});
it('snapshots manifest and recipient before awaiting the lease instead of signing later caller mutations',async()=>{
 const f=await fixture();try{await f.seed();let release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve;});f.lease.mockImplementationOnce(async()=>{await blocked;});const request=structuredClone(f.input),active=f.run(request,f.ports,new AbortController().signal);(request.manifest as {sourceCommit:string}).sourceCommit='f'.repeat(40);(request as {recipient:string}).recipient='age1'+'b'.repeat(58);release();const result=(await active).forRecoveryTools();expect(result.profile).toBe('crest.shared-release-reference.v1');if(result.profile==='crest.shared-release-reference.v1')expect(result.software.scope).toEqual(f.scope);expect(f.legacy).not.toHaveBeenCalled();}finally{await f.close();}
});
