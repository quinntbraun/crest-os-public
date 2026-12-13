import {createServer} from 'node:http';
import {S3Client} from '@aws-sdk/client-s3';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {sharedSoftwareFixture} from '../support/shared-software-fixture.ts';
import {createRecoverySharedSoftwareProtection} from '../../src/tooling/recovery-shared-software-protection.ts';
async function fixture(mode='normal'){
 const f=sharedSoftwareFixture(),calls:{method:string;version:string|null;retention:boolean}[]=[],server=createServer((request,response)=>{
  const url=new URL(request.url!,'http://localhost'),item=f.record.artifacts.find(item=>url.pathname==='/synthetic-bucket/'+item.key);calls.push({method:request.method!,version:url.searchParams.get('versionId'),retention:url.searchParams.has('retention')});
  if(!item||url.searchParams.get('versionId')!==item.versionId){response.writeHead(404);response.end();return;}
  if(request.method==='HEAD'){response.writeHead(200,{'x-amz-version-id':mode==='version'?'wrong':item.versionId,'content-length':mode==='length'?item.byteSize+1:item.byteSize,'content-type':mode==='type'?'text/plain':'application/octet-stream',...(mode==='deleted'?{'x-amz-delete-marker':'true'}:{})});response.end();return;}
  if(request.method==='GET'&&url.searchParams.has('retention')){response.writeHead(200,{'content-type':'application/xml'});response.end('<Retention><Mode>'+(mode==='governance'?'GOVERNANCE':'COMPLIANCE')+'</Mode><RetainUntilDate>'+(mode==='short'?new Date(Date.now()+86400000).toISOString():item.retainUntil)+'</RetainUntilDate></Retention>');return;}
  response.writeHead(500);response.end();
 });await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw Error();
 const client=new S3Client({region:'us-east-1',endpoint:`http://127.0.0.1:${address.port}`,forcePathStyle:true,credentials:{accessKeyId:'synthetic-testing-key',secretAccessKey:'synthetic-testing-secret'},maxAttempts:1}),protection=createRecoverySharedSoftwareProtection(client,'synthetic-bucket');
 return{...f,calls,protection,until:new Date(Date.now()+8*86400000).toISOString(),async close(){client.destroy();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}};
}
it('rechecks every exact immutable version and compliance lock without reading archive bodies',async()=>{
 const f=await fixture();try{expect(await f.protection.verify(f.record,f.scope,f.keys.publicKey,f.until,new AbortController().signal)).toEqual(f.record);expect(f.calls).toHaveLength(10);expect(f.calls.every(call=>call.method==='HEAD'||call.method==='GET'&&call.retention)).toBe(true);expect(f.calls.every(call=>f.record.artifacts.some(item=>item.versionId===call.version))).toBe(true);}finally{await f.close();}
});
it.each(['version','length','type','deleted','governance','short'])('refuses %s provider observations without writing or retrying',async mode=>{
 const f=await fixture(mode);try{await expect(f.protection.verify(f.record,f.scope,f.keys.publicKey,f.until,new AbortController().signal)).rejects.toThrow('RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED');expect(f.calls.length).toBeLessThanOrEqual(2);expect(f.calls.every(call=>call.method!=='PUT')).toBe(true);}finally{await f.close();}
});
it('refuses modified evidence and pre-cancelled work before network access',async()=>{
 const f=await fixture();try{await expect(f.protection.verify({...f.record,signature:'A'.repeat(86)+'=='},f.scope,f.keys.publicKey,f.until,new AbortController().signal)).rejects.toThrow();const c=new AbortController();c.abort();await expect(f.protection.verify(f.record,f.scope,f.keys.publicKey,f.until,c.signal)).rejects.toThrow();expect(f.calls).toHaveLength(0);}finally{await f.close();}
});
