import 'server-only';
export class PrivateHttpError extends Error{constructor(){super('PRIVATE_HTTP_FAILED');this.name='PrivateHttpError';}}
export function privateJsonResponse(body:object,status=200,cookies:string[]=[]):Response{
  const headers=new Headers({
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'private, no-store, max-age=0',
    'CDN-Cache-Control':'no-store','Surrogate-Control':'no-store',
    'Pragma':'no-cache','Expires':'0','Vary':'Cookie, Origin',
    'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
    'X-Robots-Tag':'noindex, nofollow','Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  });
  for(const value of cookies)headers.append('Set-Cookie',value);
  return new Response(JSON.stringify(body),{status,headers});
}

export async function readPrivateBytes(request:Request,signal:AbortSignal,bodyLimit:number):Promise<Uint8Array<ArrayBuffer>>{
  let reader:ReadableStreamDefaultReader<Uint8Array>|undefined;
  try{
    if(!Number.isSafeInteger(bodyLimit)||bodyLimit<1||signal.aborted||request.bodyUsed||request.headers.has('content-encoding'))throw new PrivateHttpError();
    const length=request.headers.get('content-length');
    if(length!==null&&(!/^(0|[1-9]\d*)$/.test(length)||!Number.isSafeInteger(Number(length))||Number(length)>bodyLimit))throw new PrivateHttpError();
    if(!request.body)throw new PrivateHttpError();
    reader=request.body.getReader();
    const chunks:Uint8Array[]=[];
    let size=0;
    while(true){
      // A stalled stream must not outlive the overall deadline or client cancellation.
      const part=await new Promise<ReadableStreamReadResult<Uint8Array>>((resolve,reject)=>{
        const abort=()=>reject(new PrivateHttpError());
        if(signal.aborted){abort();return;}
        signal.addEventListener('abort',abort,{once:true});
        reader!.read().then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
      });
      if(signal.aborted)throw new PrivateHttpError();
      if(part.done)break;
      if(!(part.value instanceof Uint8Array)||part.value.byteLength===0||(size+=part.value.byteLength)>bodyLimit)throw new PrivateHttpError();
      chunks.push(part.value);
    }
    if(length!==null&&Number(length)!==size)throw new PrivateHttpError();
    const result=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}
    return result;
  }catch{
    // Do not wait for a hostile source's cancellation promise to settle.
    if(reader)void reader.cancel().catch(()=>{});
    throw new PrivateHttpError();
  }finally{reader?.releaseLock();}
}

async function boundedBody(request:Request,signal:AbortSignal,bodyLimit:number){
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await readPrivateBytes(request,signal,bodyLimit));
}

export async function readFlatJsonBody(request:Request,keys:readonly string[],bodyLimit=8192):Promise<Readonly<Record<string,unknown>>>{
  try{
    if(!Number.isSafeInteger(bodyLimit)||bodyLimit<1||bodyLimit>131072)throw new PrivateHttpError();
    const signal=AbortSignal.any([request.signal,AbortSignal.timeout(5000)]),text=await boundedBody(request,signal,bodyLimit),value:unknown=JSON.parse(text);
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(key=>Object.hasOwn(value,key)))throw new PrivateHttpError();
    if(Object.values(value).some(v=>v!==null&&typeof v==='object')||(text.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==keys.length)throw new PrivateHttpError();
    return Object.freeze({...value});
  }catch{throw new PrivateHttpError();}
}

// Quotes contain ordered lines and scoped snapshots. Keep the established flat
// reader closed; this bounded path also rejects duplicate decoded nested keys.
async function readBoundedNestedJsonBody(request:Request,keys:readonly string[],bodyLimit:number,optionalKey:string|undefined,maximum:number,maximumNodes=20000):Promise<Readonly<Record<string,unknown>>>{
 try{
  if(!Number.isSafeInteger(bodyLimit)||bodyLimit<1||bodyLimit>maximum)throw new PrivateHttpError();
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(5000)]),text=await boundedBody(request,signal,bodyLimit),value:unknown=JSON.parse(text);
  if(!value||typeof value!=='object'||Array.isArray(value)||!keys.every(key=>Object.hasOwn(value,key))
   ||Object.keys(value).length!==keys.length+(optionalKey!==undefined&&Object.hasOwn(value,optionalKey)?1:0))throw new PrivateHttpError();
  const pending:{value:unknown;depth:number}[]=[{value,depth:0}];let fields=0,nodes=0;
  while(pending.length){
   const entry=pending.pop()!;if(++nodes>maximumNodes||entry.depth>16)throw new PrivateHttpError();
   if(entry.value&&typeof entry.value==='object'){
    if(!Array.isArray(entry.value))fields+=Object.keys(entry.value).length;
    for(const child of Object.values(entry.value))pending.push({value:child,depth:entry.depth+1});
   }
  }
  if((text.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==fields)throw new PrivateHttpError();
  return Object.freeze({...value});
 }catch{throw new PrivateHttpError();}
}

export function readNestedJsonBody(request:Request,keys:readonly string[],bodyLimit=131072,optionalKey?:string){return readBoundedNestedJsonBody(request,keys,bodyLimit,optionalKey,131072);}
// A bounded131072-byte evidence content plus exact references/identity wrapper.
// Existing generic callers retain their128KiB envelope and duplicate-key checks.
export function readOwnerExternalEvidenceJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,147456,undefined,147456);}
// The matching ledger permits1000 exact slices. Keep older request caps fixed.
export function readOwnerExternalMatchJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,409600,undefined,409600);}
// Explicit bounded opening-evidence envelope; existing callers retain128KiB.
export function readOpeningEvidenceJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,1114112,undefined,1114112);}
// Separate bounded path for up to1000 typed opening items; all older limits stay fixed.
export function readOpeningBalanceDetailsJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,2162688,undefined,2162688,150000);}
// Exact opening allocations plus individually bounded timing notes; keep older
// callers' byte/node limits unchanged and reject duplicate nested keys here too.
export function readReconciliationJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,1310720,undefined,1310720,100000);}

// The review carries bounded timing/exception decisions, never a client source snapshot.
// Keep all older request limits unchanged; reject duplicate decoded keys at every depth.
export function readCustodyIntervalReviewJsonBody(request:Request,keys:readonly string[]){return readBoundedNestedJsonBody(request,keys,1114112,undefined,1114112,150000);}
