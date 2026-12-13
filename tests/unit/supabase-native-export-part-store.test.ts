import {randomUUID,randomBytes} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createSupabaseNativeEncryptedExportPartStore} from '../../src/files/supabase-native-export-part-store.ts';
import {ExportObjectError} from '../../src/files/export-part-store.ts';
import type {ExportPartBinding} from '../../src/security/export-part-crypto.ts';

async function fixture(){
 const businessId=randomUUID(),binding:ExportPartBinding={businessId,actorId:randomUUID(),exportJobId:randomUUID(),generationId:randomUUID(),recoveryEpoch:randomUUID(),partId:randomUUID(),fileName:'fictional.csv',contentType:'text/csv; charset=utf-8'},objects=new Map<string,Uint8Array>(),source=Buffer.from('id,name\r\n1,Fictional customer\r\n');let loseReply=false,posts=0;
 const authorize=vi.fn(async()=> 'synthetic.token.signature');
 const fetcher:typeof fetch=async(input,init)=>{
  const key=String(input);if(init!.method==='POST'){posts++;if(objects.has(key))return new Response(JSON.stringify({statusCode:'409',error:'Duplicate'}),{status:400});objects.set(key,new Uint8Array(init!.body as Uint8Array));if(loseReply)throw Error('Private reply lost');return new Response('{}');}
  const bytes=objects.get(key);return bytes?new Response(new Uint8Array(bytes),{headers:{'content-type':'application/jose+json','content-length':String(bytes.length)}}):new Response('{}',{status:404});
 };
 const key=randomBytes(32),runtime=await createSupabaseNativeEncryptedExportPartStore({projectRef:'a'.repeat(20),bucket:'crest-os-private-exports',businessId,publicKey:'sb_publishable_'+'a'.repeat(32)},authorize,'fictional',[{id:'fictional',key}],60000,fetcher);key.fill(0);
 return {binding,objects,source,authorize,runtime,loseReply(){loseReply=true;},posts:()=>posts,signal:()=>new AbortController().signal};
}
async function denied(promise:Promise<unknown>,code:string){const error=await promise.then(()=>null,error=>error);expect(error).toBeInstanceOf(ExportObjectError);expect(error.code).toBe(code);expect(error).not.toHaveProperty('cause');}
it('uses the shared opaque intent and real codec to write/read disposable plaintext',async()=>{
 const f=await fixture();try{const sealed=await f.runtime.store.prepare(f.source,f.binding,f.signal());expect(()=>JSON.stringify(sealed)).toThrow();const intent=await f.runtime.store.writeCandidate(sealed,f.signal()),opened=await f.runtime.store.readVerified(intent,f.binding,f.signal());expect(opened.forServer().bytes).toEqual(f.source);opened.dispose();expect(()=>opened.forServer()).toThrow();expect(f.posts()).toBe(1);}finally{f.runtime.close();}
});
it('reconciles the original immutable intent after a lost write reply without resubmitting',async()=>{
 const f=await fixture();try{const sealed=await f.runtime.store.prepare(f.source,f.binding,f.signal()),intent=sealed.intentForServer();f.loseReply();await denied(f.runtime.store.writeCandidate(sealed,f.signal()),'EXPORT_OBJECT_WRITE_UNCERTAIN');expect(await f.runtime.store.verifyCandidate(intent,f.binding,f.signal())).toEqual(intent);await denied(f.runtime.store.writeCandidate(sealed,f.signal()),'EXPORT_OBJECT_REVIEW_REQUIRED');expect(f.posts()).toBe(1);}finally{f.runtime.close();}
});
it('allows only one concurrent send of the same opaque candidate',async()=>{
 const f=await fixture();try{const sealed=await f.runtime.store.prepare(f.source,f.binding,f.signal()),results=await Promise.allSettled([f.runtime.store.writeCandidate(sealed,f.signal()),f.runtime.store.writeCandidate(sealed,f.signal())]);expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);expect(results.filter(result=>result.status==='rejected')).toHaveLength(1);expect(f.posts()).toBe(1);}finally{f.runtime.close();}
});
it('refuses a different ciphertext for an already-written object',async()=>{
 const f=await fixture();try{const first=await f.runtime.store.prepare(f.source,f.binding,f.signal()),intent=await f.runtime.store.writeCandidate(first,f.signal()),second=await f.runtime.store.prepare(Buffer.from('Fictional replacement'),f.binding,f.signal());await denied(f.runtime.store.writeCandidate(second,f.signal()),'EXPORT_OBJECT_EXISTS');expect(await f.runtime.store.verifyCandidate(intent,f.binding,f.signal())).toEqual(intent);}finally{f.runtime.close();}
});
it('rejects provider corruption and a changed recorded intent',async()=>{
 const f=await fixture();try{const sealed=await f.runtime.store.prepare(f.source,f.binding,f.signal()),intent=await f.runtime.store.writeCandidate(sealed,f.signal());await denied(f.runtime.store.verifyCandidate({...intent,ciphertextSha256:'0'.repeat(64)},f.binding,f.signal()),'EXPORT_OBJECT_REVIEW_REQUIRED');const bytes=f.objects.values().next().value!;bytes[Math.floor(bytes.length/2)]!^=1;await denied(f.runtime.store.readVerified(intent,f.binding,f.signal()),'EXPORT_OBJECT_REVIEW_REQUIRED');}finally{f.runtime.close();}
});
it('does not obtain another business credential or accept reads after closing',async()=>{
 const f=await fixture();try{const sealed=await f.runtime.store.prepare(f.source,{...f.binding,businessId:randomUUID()},f.signal());await denied(f.runtime.store.writeCandidate(sealed,f.signal()),'EXPORT_OBJECT_WRITE_UNCERTAIN');expect(f.authorize).not.toHaveBeenCalled();const own=await f.runtime.store.prepare(f.source,f.binding,f.signal()),intent=own.intentForServer();f.runtime.close();await denied(f.runtime.store.readVerified(intent,f.binding,f.signal()),'EXPORT_OBJECT_REVIEW_REQUIRED');expect(f.posts()).toBe(0);}finally{f.runtime.close();}
});
