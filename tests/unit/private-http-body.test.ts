import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFlatJsonBody,readNestedJsonBody,readPrivateBytes,readOpeningEvidenceJsonBody,readOpeningBalanceDetailsJsonBody,readOwnerExternalEvidenceJsonBody} from '../../src/security/private-http.ts';
const request=(text:string,headers:Record<string,string>={})=>new Request('https://crest.example.com/private',{method:'POST',headers,body:text});
it('bounds the evidence content wrapper independently without weakening ordinary bodies or decoded-key refusal',async()=>{
 const text=JSON.stringify({save:{content:'x'.repeat(131072)},reviewEpoch:'opaque'});
 expect(await readOwnerExternalEvidenceJsonBody(request(text),['save','reviewEpoch'])).toEqual(JSON.parse(text));
 await expect(readNestedJsonBody(request(text),['save','reviewEpoch'])).rejects.toThrow();
 await expect(readOwnerExternalEvidenceJsonBody(request(JSON.stringify({save:'x'.repeat(147456),reviewEpoch:'opaque'})),['save','reviewEpoch'])).rejects.toThrow();
 await expect(readOwnerExternalEvidenceJsonBody(request('{"save":{"id":"a","i\\u0064":"b"},"reviewEpoch":"opaque"}'),['save','reviewEpoch'])).rejects.toThrow();
});
it('balance evidence keeps its own bounded envelope and rejects decoded duplicate keys',async()=>{
 const body=JSON.stringify({draft:'x'.repeat(1200000)});expect(await readOpeningBalanceDetailsJsonBody(request(body),['draft'])).toEqual(JSON.parse(body));
 await expect(readOpeningEvidenceJsonBody(request(body),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readOpeningBalanceDetailsJsonBody(request(JSON.stringify({draft:'x'.repeat(2162688)})),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readOpeningBalanceDetailsJsonBody(request('{"draft":{"reference":"a","refe\\u0072ence":"b"}}'),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
});
it('default8KiB and explicitly bounded larger bodies count exact UTF8 bytes',async()=>{
 const text=JSON.stringify({notes:'😀'.repeat(4000)}),bytes=Buffer.byteLength(text);
 await expect(readFlatJsonBody(request(text),['notes'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 expect(await readFlatJsonBody(request(text,{'content-length':String(bytes)}),['notes'],bytes)).toEqual({notes:'😀'.repeat(4000)});
 await expect(readFlatJsonBody(request(text),['notes'],bytes-1)).rejects.toThrow('PRIVATE_HTTP_FAILED');
});
it.each([0,-1,131073,NaN,Infinity,1.5])('refuses an unbounded or invalid configured cap: %s',async size=>{await expect(readFlatJsonBody(request('{}'),[],size)).rejects.toThrow('PRIVATE_HTTP_FAILED');});
it('larger allowance retains declared length, encoding and duplicate-key rejection',async()=>{
 for(const [text,headers] of [[JSON.stringify({notes:'é'}),{'content-length':'13'}],['{"notes":"first","no\\u0074es":"second"}',{}],['{"notes":"value"}',{'content-encoding':'gzip'}]] as const)await expect(readFlatJsonBody(request(text,headers),['notes'],131072)).rejects.toThrow('PRIVATE_HTTP_FAILED');
});
it('chunked oversized bodies are cancelled without accepting partial content',async()=>{
 const cancel=vi.fn(),stream=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new TextEncoder().encode('{"notes":"'));controller.enqueue(new Uint8Array(131072).fill(32));},cancel});
 const value=new Request('https://crest.example.com/private',{method:'POST',body:stream,duplex:'half'} as RequestInit);
 await expect(readFlatJsonBody(value,['notes'],131072)).rejects.toThrow('PRIVATE_HTTP_FAILED');expect(cancel).toHaveBeenCalledTimes(1);
});

it('only admits the named optional nested field when enabled and still rejects duplicate keys',async()=>{
 const input='{"amount":"4500","fundsMappingId":"fictional"}';
 expect(await readNestedJsonBody(request(input),['amount'],8192,'fundsMappingId')).toEqual({amount:'4500',fundsMappingId:'fictional'});
 await expect(readNestedJsonBody(request(input),['amount'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readNestedJsonBody(request('{"amount":"4500","unknown":"x"}'),['amount'],8192,'fundsMappingId')).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readNestedJsonBody(request('{"amount":"4500","fundsMappingId":"first","fundsMappin\\u0067Id":"second"}'),['amount'],8192,'fundsMappingId')).rejects.toThrow('PRIVATE_HTTP_FAILED');
});

it('binary envelopes preserve raw byte order and apply the same Content-Length bound',async()=>{
 const bytes=new Uint8Array([239,187,191,10,0,255]);
 const input=(headers:Record<string,string>={})=>new Request('https://crest.example.com/private',{
  method:'POST',body:bytes,headers});
 const signal=new AbortController().signal;
 expect(await readPrivateBytes(input({'content-length':'6'}),signal,6)).toEqual(bytes);
 await expect(readPrivateBytes(input(),signal,5)).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readPrivateBytes(input({'content-length':'7'}),signal,8)).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readPrivateBytes(input({'content-encoding':'gzip'}),signal,8)).rejects.toThrow('PRIVATE_HTTP_FAILED');
});

it('opening evidence has a fixed larger envelope while standard nested bodies stay closed',async()=>{
 const body=JSON.stringify({draft:{reference:'x'.repeat(150000)}});
 await expect(readNestedJsonBody(request(body),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 expect(await readOpeningEvidenceJsonBody(request(body),['draft'])).toEqual(JSON.parse(body));
 await expect(readOpeningEvidenceJsonBody(request(JSON.stringify({draft:'x'.repeat(1114112)})),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
 await expect(readOpeningEvidenceJsonBody(request('{"draft":{"reference":"a","reference":"b"}}'),['draft'])).rejects.toThrow('PRIVATE_HTTP_FAILED');
});
