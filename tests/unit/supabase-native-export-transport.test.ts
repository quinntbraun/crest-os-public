import {randomUUID,createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createSupabaseNativeExportTransport} from '../../src/files/supabase-native-export-transport.ts';
import {ExportObjectError} from '../../src/files/export-part-store.ts';
import type {ExportPartIntent} from '../../src/files/export-part-store.ts';
import {exportPartObjectKey} from '../../src/security/export-part-crypto.ts';
import type {ExportPartBinding} from '../../src/security/export-part-crypto.ts';

const sha=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex'),signal=()=>new AbortController().signal,token='fixture.token.signature';
function fixture(){
 const binding:ExportPartBinding={businessId:randomUUID(),actorId:randomUUID(),exportJobId:randomUUID(),generationId:randomUUID(),recoveryEpoch:randomUUID(),partId:randomUUID(),fileName:'fictional.csv',contentType:'text/csv; charset=utf-8'},bytes=Buffer.from('Fictional ciphertext transport bytes');
 const intent:ExportPartIntent={formatVersion:1,objectKey:exportPartObjectKey(binding),keyId:'fictional',plaintextBytes:1,plaintextSha256:sha(Buffer.from('x')),ciphertextBytes:bytes.length,ciphertextSha256:sha(bytes)};
 return {binding,bytes,intent,config:{projectRef:'wtvrdnelpasgislexdhl',bucket:'crest-os-private-exports',businessId:binding.businessId,publicKey:'sb_publishable_'+'a'.repeat(32)}};
}
const response=(bytes:Uint8Array,headers:Record<string,string>={})=>new Response(new Uint8Array(bytes),{headers:{'content-type':'application/jose+json','content-length':String(bytes.length),...headers}});
async function denied(promise:Promise<unknown>,code='EXPORT_OBJECT_REVIEW_REQUIRED'){
 const error=await promise.then(()=>null,error=>error);expect(error).toBeInstanceOf(ExportObjectError);expect(error.message).toBe(code);expect(error).not.toHaveProperty('cause');
}
it.each([
 {projectRef:'wtvrdnelpasgislexdhl.evil.example.com'},
 {bucket:'../other'},
 {publicKey:'sb_secret_'+'a'.repeat(32)},
 {publicKey:'sb_publishable_'+'a'.repeat(32)+'\n'},
 {unexpected:true}
])('rejects unsafe endpoint, path or credential configuration %j',change=>{
 const f=fixture();expect(()=>createSupabaseNativeExportTransport({...f.config,...change},async()=>token)).toThrow(ExportObjectError);
});
it('writes only to the fixed private route with create-only headers, identity encoding and no redirects',async()=>{
 const f=fixture(),authorize=vi.fn(async()=>token),fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response('{}'));
 const transport=createSupabaseNativeExportTransport(f.config,authorize,fetcher);await transport.write(f.intent,f.binding,f.bytes,signal());
 expect(fetcher).toHaveBeenCalledTimes(1);const [url,init]=fetcher.mock.calls[0]!;
 expect(url).toBe('https://'+f.config.projectRef+'.supabase.co/storage/v1/object/'+f.config.bucket+'/'+f.intent.objectKey);
 expect(init).toMatchObject({method:'POST',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+token,apikey:f.config.publicKey,'x-upsert':'false','accept-encoding':'identity','content-type':'application/jose+json'}});expect(authorize).toHaveBeenCalledTimes(1);
});
it('snapshots ciphertext before asynchronous authorization',async()=>{
 const f=fixture(),original=Buffer.from(f.bytes);let admit!:(value:string)=>void;const access=new Promise<string>(resolve=>{admit=resolve;});let sent:Uint8Array|undefined;
 const fetcher=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{sent=new Uint8Array(init!.body as Uint8Array);return new Response('{}');});
 const transport=createSupabaseNativeExportTransport(f.config,()=>access,fetcher),pending=transport.write(f.intent,f.binding,f.bytes,signal());f.bytes.fill(0);admit(token);await pending;expect(Buffer.from(sent!)).toEqual(original);
});
it('refuses another business, changed intent and changed bytes before obtaining credentials',async()=>{
 const f=fixture(),authorize=vi.fn(async()=>token),fetcher=vi.fn(async()=>new Response('{}')),transport=createSupabaseNativeExportTransport(f.config,authorize,fetcher);
 await denied(transport.read(f.intent,{...f.binding,businessId:randomUUID()},signal()));
 await denied(transport.write({...f.intent,objectKey:'exports/../escape'},f.binding,f.bytes,signal()));
 await denied(transport.write(f.intent,f.binding,Buffer.alloc(f.bytes.length),signal()));expect(authorize).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();
});
it('reports only a typed duplicate as an existing immutable object',async()=>{
 const f=fixture(),fetcher=vi.fn(async()=>new Response(JSON.stringify({statusCode:'409',error:'Duplicate',message:'The resource already exists'}),{status:400})),transport=createSupabaseNativeExportTransport(f.config,async()=>token,fetcher);
 await denied(transport.write(f.intent,f.binding,f.bytes,signal()),'EXPORT_OBJECT_EXISTS');expect(fetcher).toHaveBeenCalledTimes(1);
});
it.each([400,401,409,413,500])('keeps an unrecognized HTTP%s write outcome uncertain without retrying',async status=>{
 const f=fixture(),fetcher=vi.fn(async()=>new Response('Untrusted provider detail',{status})),transport=createSupabaseNativeExportTransport(f.config,async()=>token,fetcher);
 await denied(transport.write(f.intent,f.binding,f.bytes,signal()),'EXPORT_OBJECT_WRITE_UNCERTAIN');expect(fetcher).toHaveBeenCalledTimes(1);
});
it('does not retry after a lost write reply',async()=>{
 const f=fixture(),fetcher=vi.fn(async()=>{throw Error('Private provider failure');}),transport=createSupabaseNativeExportTransport(f.config,async()=>token,fetcher);
 await denied(transport.write(f.intent,f.binding,f.bytes,signal()),'EXPORT_OBJECT_WRITE_UNCERTAIN');expect(fetcher).toHaveBeenCalledTimes(1);
});
it('reads exact verified ciphertext and obtains fresh credentials for every operation',async()=>{
 const f=fixture(),authorize=vi.fn().mockResolvedValueOnce('first.token.signature').mockResolvedValueOnce('second.token.signature'),fetcher=vi.fn(async()=>response(f.bytes)),transport=createSupabaseNativeExportTransport(f.config,authorize,fetcher);
 expect(await transport.read(f.intent,f.binding,signal())).toEqual(f.bytes);expect(await transport.read(f.intent,f.binding,signal())).toEqual(f.bytes);
 expect(authorize).toHaveBeenCalledTimes(2);expect(fetcher.mock.calls.map(call=>new Headers((call as unknown as [string,RequestInit])[1].headers).get('Authorization'))).toEqual(['Bearer first.token.signature','Bearer second.token.signature']);
});
it.each(['missing-length','wrong-length','wrong-type','wrong-digest','truncated','oversized'])('rejects %s ciphertext',async mode=>{
 const f=fixture();let cancelled=false;
 const fetcher=vi.fn(async()=>{
  if(mode==='oversized')return new Response(new ReadableStream({start(controller){controller.enqueue(new Uint8Array(f.bytes.length+1));},cancel(){cancelled=true;}}),{headers:{'content-type':'application/jose+json','content-length':String(f.bytes.length)}});
  const result=response(mode==='wrong-digest'?Buffer.alloc(f.bytes.length):mode==='truncated'?f.bytes.subarray(1):f.bytes);
  if(mode==='missing-length')result.headers.delete('content-length');if(mode==='wrong-length')result.headers.set('content-length','999');if(mode==='wrong-type')result.headers.set('content-type','text/plain');if(mode==='truncated')result.headers.set('content-length',String(f.bytes.length));return result;
 });
 const transport=createSupabaseNativeExportTransport(f.config,async()=>token,fetcher);await denied(transport.read(f.intent,f.binding,signal()));if(mode==='oversized')expect(cancelled).toBe(true);
});
it('cancels stalled authorization and makes no provider request',async()=>{
 const f=fixture(),fetcher=vi.fn(async()=>new Response('{}')),transport=createSupabaseNativeExportTransport(f.config,()=>new Promise(()=>{}),fetcher,10);
 await denied(transport.read(f.intent,f.binding,signal()));expect(fetcher).not.toHaveBeenCalled();
});
it('closes an in-flight read and refuses future operations',async()=>{
 const f=fixture();let started!:()=>void;const ready=new Promise<void>(resolve=>{started=resolve;});
 const fetcher=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>new Promise<Response>((_resolve,reject)=>{init!.signal!.addEventListener('abort',()=>reject(Error('Cancelled')),{once:true});started();}));
 const transport=createSupabaseNativeExportTransport(f.config,async()=>token,fetcher),pending=transport.read(f.intent,f.binding,signal());await ready;transport.close();await denied(pending);await denied(transport.read(f.intent,f.binding,signal()));expect(fetcher).toHaveBeenCalledTimes(1);expect(()=>JSON.stringify(transport)).toThrow(ExportObjectError);
});
