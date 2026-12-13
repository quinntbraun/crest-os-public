import {it,expect,vi} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {createSessionSourceExportStore} from '../../src/server/session-source-export-store.ts';
import type {ExportPartBinding} from '../../src/security/export-part-crypto.ts';
vi.mock('server-only',()=>({}));

async function fixture(){
 const businessId=randomUUID(),actorId=randomUUID(),projectRef='a'.repeat(20),objects=new Map<string,Uint8Array>(),requests:string[]=[];
 let actor=actorId,issuer=`https://${projectRef}.supabase.co/auth/v1`,revoke=false;
 const sessions={privateExportStorageAccess:vi.fn(async(credential:string)=>{
  if(revoke)throw Error('Private session refusal');
  let token:string|undefined=credential+'.token.signature';
  return {evidenceForServer:()=>({actorId:actor,provider:{issuer}}),takeTokenForStorageRequest:()=>{if(!token)throw Error();const value=token;token=undefined;return value;}};
 })};
 const fetcher:typeof fetch=async(url,init)=>{
  requests.push(new Headers(init?.headers).get('authorization')!);
  if(init?.method==='POST'){objects.set(String(url),new Uint8Array(init.body as Uint8Array));return new Response('{}');}
  const bytes=objects.get(String(url));return bytes?new Response(new Uint8Array(bytes),{headers:{'content-length':String(bytes.length),'content-type':'application/jose+json'}}):new Response('{}',{status:404});
 };
 const key=randomBytes(32),directory=await createSessionSourceExportStore({businessId,projectRef,bucket:'crest-os-private-exports',publicKey:'sb_publishable_'+'a'.repeat(32)},sessions,'fictional',[{id:'fictional',key}],fetcher);key.fill(0);
 const binding:ExportPartBinding={businessId,actorId,exportJobId:randomUUID(),generationId:randomUUID(),recoveryEpoch:randomUUID(),partId:randomUUID(),fileName:'fictional.csv',contentType:'text/csv; charset=utf-8'};
 return {directory,binding,actorId,sessions,requests,signal:()=>new AbortController().signal,wrongActor(){actor=randomUUID();},wrongIssuer(){issuer='https://other.invalid/auth/v1';},revoke(){revoke=true;}};
}
it('keeps separate sessions and verifies fresh access for each write and read with one shared key ring',async()=>{
 const f=await fixture();try{
  const a=f.directory.forSession('first',f.actorId),b=f.directory.forSession('second',f.actorId),source=Buffer.from('fictional customer');
  const sealed=await a.store.prepare(source,f.binding,f.signal()),intent=await a.store.writeCandidate(sealed,f.signal());
  const opened=await b.store.readVerified(intent,f.binding,f.signal());expect(opened.forServer().bytes).toEqual(source);opened.dispose();
  expect(f.requests).toEqual(['Bearer first.token.signature','Bearer first.token.signature','Bearer second.token.signature']);
  expect(f.sessions.privateExportStorageAccess.mock.calls.map(call=>call[0])).toEqual(['first','first','second']);
  expect(()=>JSON.stringify(f.directory)).toThrow();expect(()=>JSON.stringify(a)).toThrow();a.close();b.close();
 }finally{f.directory.close();}
});
for(const mode of ['wrongActor','wrongIssuer','revoke'] as const)it('refuses '+mode+' before delivering any provider request',async()=>{
 const f=await fixture();try{
  const scoped=f.directory.forSession('fictional',f.actorId),sealed=await scoped.store.prepare(Buffer.from('fictional'),f.binding,f.signal());f[mode]();
  await expect(scoped.store.writeCandidate(sealed,f.signal())).rejects.toThrow();expect(f.requests).toEqual([]);
 }finally{f.directory.close();}
});
it('closing one session leaves another usable; shutdown closes every outstanding store',async()=>{
 const f=await fixture();const a=f.directory.forSession('first',f.actorId),b=f.directory.forSession('second',f.actorId);
 const sealed=await a.store.prepare(Buffer.from('fictional'),f.binding,f.signal());a.close();
 await expect(a.store.writeCandidate(sealed,f.signal())).rejects.toThrow();expect(f.requests).toEqual([]);
 const other=await b.store.prepare(Buffer.from('fictional'),f.binding,f.signal());await b.store.writeCandidate(other,f.signal());
 expect(f.requests).toEqual(['Bearer second.token.signature','Bearer second.token.signature']);
 const final=await b.store.prepare(Buffer.from('fictional'),{...f.binding,partId:randomUUID()},f.signal());f.directory.close();
 await expect(b.store.writeCandidate(final,f.signal())).rejects.toThrow();expect(f.requests).toHaveLength(2);
 expect(()=>f.directory.forSession('third',f.actorId)).toThrow();
});
it('captures the configured project before asynchronous key import',async()=>{
 const businessId=randomUUID(),actorId=randomUUID(),config={businessId,projectRef:'a'.repeat(20),bucket:'crest-os-private-exports',publicKey:'sb_publishable_'+'a'.repeat(32)},calls:string[]=[];
 const sessions={privateExportStorageAccess:async()=>({evidenceForServer:()=>({actorId,provider:{issuer:'https://'+'a'.repeat(20)+'.supabase.co/auth/v1'}}),takeTokenForStorageRequest:()=> 'synthetic.token.signature'})};
 const key=randomBytes(32),pending=createSessionSourceExportStore(config,sessions,'fictional',[{id:'fictional',key}],async url=>{calls.push(String(url));return new Response('{}',{status:404});});
 config.projectRef='b'.repeat(20);config.businessId=randomUUID();const directory=await pending;key.fill(0);
 try{
  const binding:ExportPartBinding={businessId,actorId,exportJobId:randomUUID(),generationId:randomUUID(),recoveryEpoch:randomUUID(),partId:randomUUID(),fileName:'fictional.csv',contentType:'text/csv; charset=utf-8'};
  const scope=directory.forSession('fictional',actorId),sealed=await scope.store.prepare(Buffer.from('fictional'),binding,new AbortController().signal);
  await expect(scope.store.readVerified(sealed.intentForServer(),binding,new AbortController().signal)).rejects.toThrow();
  expect(calls).toHaveLength(1);expect(new URL(calls[0]!).hostname).toBe('a'.repeat(20)+'.supabase.co');
 }finally{directory.close();}
});
it('returns a verified download after releasing its private request handle and rechecks the next session',async()=>{
 const f=await fixture();try{
  const worker=f.directory.forSession('first',f.actorId),sealed=await worker.store.prepare(Buffer.from('fictional download'),f.binding,f.signal());
  const intent=await worker.store.writeCandidate(sealed,f.signal());worker.close();
  const opened=await f.directory.readVerifiedForSession('second',f.actorId,intent,f.binding,f.signal());
  expect(opened.forServer().bytes).toEqual(Buffer.from('fictional download'));opened.dispose();
  expect(f.requests).toHaveLength(3);f.revoke();
  await expect(f.directory.readVerifiedForSession('second',f.actorId,intent,f.binding,f.signal())).rejects.toThrow();expect(f.requests).toHaveLength(3);
 }finally{f.directory.close();}
});
