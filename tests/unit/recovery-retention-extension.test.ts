import {createServer} from 'node:http';
import {createHash,randomUUID} from 'node:crypto';
import {S3Client} from '@aws-sdk/client-s3';
import {expect,it} from 'vitest';
import {createRecoveryRetentionExtension} from '../../src/tooling/recovery-retention-extension.ts';

async function fixture(mode='normal',attempts=1){
 const now=Math.floor(Date.now()/1000)*1000,old=new Date(now+35*86400000).toISOString(),target=new Date(now+400*86400000).toISOString();
 const bytes=Buffer.from('age-encryption.org/v1\nsynthetic encrypted-object protocol fixture\n');
 const artifact={key:`recovery/${randomUUID()}/artifacts/${randomUUID()}.age`,versionId:'synthetic-exact-version',byteSize:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),retainUntil:old};
 const cancellation=new AbortController();let until=mode==='longer'?new Date(now+450*86400000).toISOString():old,puts=0,reads=0;
 const calls:{method:string;version:string|null;retention:boolean;bypass:string|undefined}[]=[];
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url!,'http://127.0.0.1');calls.push({method:req.method!,version:url.searchParams.get('versionId'),retention:url.searchParams.has('retention'),bypass:req.headers['x-amz-bypass-governance-retention'] as string|undefined});
  if(url.pathname!=='/crest-test-vault/'+artifact.key||url.searchParams.get('versionId')!==artifact.versionId||!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256 ')){res.writeHead(403);res.end();return;}
  if(url.searchParams.has('retention')){
   if(req.method==='PUT'){
    puts++;const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));const body=Buffer.concat(chunks).toString();
    const date=body.match(/<RetainUntilDate>([^<]+)<\/RetainUntilDate>/)?.[1];
    if(!date||!body.includes('<Mode>COMPLIANCE</Mode>')||Date.parse(date)<Date.parse(until)||req.headers['x-amz-bypass-governance-retention']){res.writeHead(400);res.end();return;}
    if(mode==='denied'){res.writeHead(403);res.end();return;}
    if(mode!=='ignored')until=new Date(date).toISOString();
    if(mode==='lost-reply'){req.socket.destroy();return;}
    if(mode==='cancel-after-write')cancellation.abort();
    res.writeHead(200);res.end();return;
   }
   if(mode==='readback-error'&&puts){res.writeHead(503);res.end();return;}
   if(mode==='mutate-input')artifact.sha256='0'.repeat(64);
   const lockMode=mode==='governance'||mode==='downgraded'&&puts?'GOVERNANCE':'COMPLIANCE';
   res.writeHead(200,{'content-type':'application/xml'});res.end(`<Retention xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Mode>${lockMode}</Mode><RetainUntilDate>${until}</RetainUntilDate></Retention>`);return;
  }
  reads++;const data=mode==='corrupt'?Buffer.from('x'.repeat(bytes.length)):bytes;
  res.writeHead(200,{'content-type':'application/octet-stream','content-length':data.length,'x-amz-version-id':mode==='wrong-version'?'other':artifact.versionId});res.end(data);
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw Error('fixture');
 const client=new S3Client({region:'auto',endpoint:`http://127.0.0.1:${address.port}`,forcePathStyle:true,maxAttempts:attempts,credentials:{accessKeyId:'synthetic-access-key',secretAccessKey:'synthetic-secret-key'},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
 return{artifact,target,calls,cancellation,puts:()=>puts,reads:()=>reads,extend:createRecoveryRetentionExtension(client,'crest-test-vault',1000).extend,async close(){client.destroy();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}};
}
const signal=()=>new AbortController().signal;
it('extends only the exact immutable version, verifies protection, and reads ciphertext once',async()=>{
 const f=await fixture();try{expect(await f.extend(f.artifact,f.target,signal())).toEqual({...f.artifact,retainUntil:f.target});expect(f.puts()).toBe(1);expect(f.reads()).toBe(1);expect(f.calls.every(call=>call.version===f.artifact.versionId&&call.bypass===undefined)).toBe(true);expect(f.calls.every(call=>call.method==='GET'||call.method==='PUT'&&call.retention)).toBe(true);}finally{await f.close();}
});
it('preserves longer existing compliance protection without writing',async()=>{
 const f=await fixture('longer');try{const result=await f.extend(f.artifact,f.target,signal());expect(Date.parse(result.retainUntil)).toBeGreaterThan(Date.parse(f.target));expect(f.puts()).toBe(0);expect(f.reads()).toBe(1);}finally{await f.close();}
});
for(const mode of ['governance','corrupt','wrong-version'])it(`refuses ${mode} before any retention write`,async()=>{
 const f=await fixture(mode);try{await expect(f.extend(f.artifact,f.target,signal())).rejects.toBeDefined();expect(f.puts()).toBe(0);}finally{await f.close();}
});
for(const mode of ['ignored','downgraded','denied','lost-reply','readback-error'])it(`records uncertainty after ${mode} without retrying`,async()=>{
 const f=await fixture(mode);try{await expect(f.extend(f.artifact,f.target,signal())).rejects.toMatchObject({code:'RECOVERY_RETENTION_WRITE_UNCERTAIN'});expect(f.puts()).toBe(1);}finally{await f.close();}
});
it('does not claim success if cancellation follows a submitted extension',async()=>{
 const f=await fixture('cancel-after-write');try{await expect(f.extend(f.artifact,f.target,f.cancellation.signal)).rejects.toMatchObject({code:'RECOVERY_RETENTION_WRITE_UNCERTAIN'});expect(f.puts()).toBe(1);}finally{await f.close();}
});
it('uses the original receipt if the caller changes its object during verification',async()=>{
 const f=await fixture('mutate-input'),original={...f.artifact};try{expect(await f.extend(f.artifact,f.target,signal())).toEqual({...original,retainUntil:f.target});expect(f.artifact.sha256).not.toBe(original.sha256);}finally{await f.close();}
});
it('rejects shortening, an excessive horizon, malformed dates and extra receipt fields',async()=>{
 const f=await fixture();try{
  for(const date of [new Date(Date.parse(f.artifact.retainUntil)-86400000).toISOString(),new Date(Date.now()+501*86400000).toISOString(),'2030-01-01'])await expect(f.extend(f.artifact,date,signal())).rejects.toBeDefined();
  await expect(f.extend({...f.artifact,extra:true} as typeof f.artifact,f.target,signal())).rejects.toBeDefined();expect(f.calls).toHaveLength(0);
 }finally{await f.close();}
});
it('refuses automatic SDK retries and pre-cancelled work before requests',async()=>{
 const f=await fixture('normal',2);try{await expect(f.extend(f.artifact,f.target,signal())).rejects.toBeDefined();expect(f.calls).toHaveLength(0);}finally{await f.close();}
 const cancelled=await fixture();try{await expect(cancelled.extend(cancelled.artifact,cancelled.target,AbortSignal.abort())).rejects.toBeDefined();expect(cancelled.calls).toHaveLength(0);}finally{await cancelled.close();}
});
