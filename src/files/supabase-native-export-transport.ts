import 'server-only';
import {createHash} from 'node:crypto';
import {ExportObjectError,parseExportPartIntent} from './export-part-intent.ts';
import type {ExportPartIntent} from './export-part-intent.ts';
import {parseExportPartBinding,maximumEncryptedExportPartBytes} from '../security/export-part-crypto.ts';
import type {ExportPartBinding} from '../security/export-part-crypto.ts';

type Configuration=Readonly<{projectRef:string;bucket:string;businessId:string;publicKey:string}>;
export type SupabaseNativeExportStorageConfiguration=Omit<Configuration,'businessId'>;
type Authorization=(signal:AbortSignal)=>Promise<string>;
const require=(value:unknown):void=>{if(!value)throw new ExportObjectError();};
const check=(signal:AbortSignal)=>require(!signal.aborted);
const digest=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
export function parseSupabaseNativeExportStorageConfiguration(input:unknown):SupabaseNativeExportStorageConfiguration{
 require(input!==null&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===3&&['projectRef','bucket','publicKey'].every(key=>Object.hasOwn(input,key)));
 const value=input as Record<string,unknown>;
 require(typeof value.projectRef==='string'&&/^[a-z0-9]{20}$/.test(value.projectRef)&&typeof value.bucket==='string'&&/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(value.bucket));
 require(typeof value.publicKey==='string'&&/^sb_publishable_[A-Za-z0-9_-]{16,512}$/.test(value.publicKey));
 return Object.freeze({projectRef:value.projectRef as string,bucket:value.bucket as string,publicKey:value.publicKey as string});
}

// Transport proposal only, not a production grant or an application-session
// verifier. Trusted composition must supply fresh authorized provider access
// for each operation, after owner/business/job checks, and persist write intent.
// There is no shared session cache, retry, list, delete, overwrite or signed URL.
export function createSupabaseNativeExportTransport(input:Configuration,authorize:Authorization,fetcher:typeof fetch=fetch,timeoutMs=60000){
 require(input!==null&&typeof input==='object'&&Object.keys(input).length===4&&['projectRef','bucket','businessId','publicKey'].every(key=>Object.hasOwn(input,key)));
 const storage=parseSupabaseNativeExportStorageConfiguration({projectRef:input.projectRef,bucket:input.bucket,publicKey:input.publicKey});
 require(typeof input.businessId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.businessId));
 require(typeof authorize==='function'&&typeof fetcher==='function'&&Number.isSafeInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000);
 const config=Object.freeze({...storage,businessId:input.businessId}),base=`https://${config.projectRef}.supabase.co/storage/v1/object/${config.bucket}/`,stop=new AbortController();let closed=false;
 const deadline=(external:AbortSignal)=>AbortSignal.any([external,stop.signal,AbortSignal.timeout(timeoutMs)]);
 const expected=(raw:ExportPartIntent,rawBinding:ExportPartBinding)=>{require(!closed);const binding=parseExportPartBinding(rawBinding);require(binding.businessId===config.businessId);return parseExportPartIntent(raw,binding);};
 async function headers(signal:AbortSignal){
  check(signal);require(!closed);let abort=()=>{};
  const interrupted=new Promise<never>((_,reject)=>{abort=()=>reject(new ExportObjectError());signal.addEventListener('abort',abort,{once:true});});
  try{const token=await Promise.race([authorize(signal),interrupted]);check(signal);require(!closed&&typeof token==='string'&&token.length<=16384&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token));return {apikey:config.publicKey,Authorization:'Bearer '+token,'accept-encoding':'identity'};}
  finally{signal.removeEventListener('abort',abort);}
 }
 async function readBounded(response:Response,maximum:number,signal:AbortSignal){
  require(response.body);const reader=response.body!.getReader(),chunks:Buffer[]=[];let size=0;
  const abort=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
  try{for(;;){check(signal);const {done,value}=await reader.read();check(signal);if(done)break;require(value instanceof Uint8Array);size+=value.byteLength;require(size<=maximum&&size<=maximumEncryptedExportPartBytes);chunks.push(Buffer.from(value));}return Buffer.concat(chunks,size);}
  finally{signal.removeEventListener('abort',abort);await reader.cancel().catch(()=>{});reader.releaseLock();}
 }
 return Object.freeze({
  async write(raw:ExportPartIntent,binding:ExportPartBinding,ciphertext:Uint8Array,external:AbortSignal):Promise<void>{
   let dispatched=false,bytes:Buffer|undefined,response:Response|undefined;
   try{
    const intent=expected(raw,binding),signal=deadline(external);check(signal);require(ciphertext instanceof Uint8Array&&ciphertext.byteLength===intent.ciphertextBytes);bytes=Buffer.from(ciphertext);require(digest(bytes)===intent.ciphertextSha256);
    const authentication=await headers(signal);check(signal);dispatched=true;
    response=await fetcher(base+intent.objectKey,{method:'POST',headers:{...authentication,'content-type':'application/jose+json','cache-control':'no-store','content-disposition':'attachment','x-upsert':'false'},body:new Uint8Array(bytes),redirect:'error',cache:'no-store',signal});
    check(signal);require(!closed);
    if(response.ok)return;
    if([400,409].includes(response.status)){
     const body=await readBounded(response,2048,signal);let value:unknown;try{value=JSON.parse(body.toString('utf8'));}catch{/* Unknown replies retain an uncertain write outcome. */}
     if(value!==null&&typeof value==='object'&&'statusCode' in value&&'error' in value&&Number(value.statusCode)===409&&value.error==='Duplicate')throw new ExportObjectError('EXPORT_OBJECT_EXISTS');
    }
    throw new ExportObjectError('EXPORT_OBJECT_WRITE_UNCERTAIN');
   }catch(error){if(error instanceof ExportObjectError&&error.code==='EXPORT_OBJECT_EXISTS')throw error;throw new ExportObjectError(dispatched?'EXPORT_OBJECT_WRITE_UNCERTAIN':'EXPORT_OBJECT_REVIEW_REQUIRED');}
   finally{bytes?.fill(0);await response?.body?.cancel().catch(()=>{});}
  },
  async read(raw:ExportPartIntent,binding:ExportPartBinding,external:AbortSignal):Promise<Uint8Array>{
   let response:Response|undefined;
   try{
    const intent=expected(raw,binding),signal=deadline(external),authentication=await headers(signal);check(signal);
    response=await fetcher(base+intent.objectKey,{method:'GET',headers:authentication,redirect:'error',cache:'no-store',signal});check(signal);require(!closed&&response.ok);
    const length=response.headers.get('content-length');require(length!==null&&/^[1-9][0-9]*$/.test(length!)&&Number(length)===intent.ciphertextBytes&&response.headers.get('content-type')==='application/jose+json');
    const bytes=await readBounded(response,intent.ciphertextBytes,signal);check(signal);require(!closed&&bytes.length===intent.ciphertextBytes&&digest(bytes)===intent.ciphertextSha256);return bytes;
   }catch{throw new ExportObjectError();}
   finally{await response?.body?.cancel().catch(()=>{});}
  },
  close(){closed=true;stop.abort();},
  toJSON():never{throw new ExportObjectError();}
 });
}
