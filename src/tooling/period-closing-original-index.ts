import 'server-only';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,unlink} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {periodClosing168OriginalContext} from './period-closing168-recovery.ts';
import {verifiedPeriodClosing168RetainedArchive} from './recovery-retained-archive.ts';
import {createRecoveryFileEncryption,createRecoveryArtifactRestore} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import type {createRecoveryVault,RecoveryVaultArtifact} from './recovery-vault.ts';
import type {createRecoveryAttempt} from './recovery-attempt.ts';
import {ownerWorkspace167SourceProfile} from './owner-workspace167-catalog.ts';
import {closingOriginalBinding,closingOriginalArtifact,closingOriginalPlaintext,closingOriginalEntry,readClosingOriginalRoot,readClosingOriginalPage} from './period-closing-original-index-contract.ts';
import type {ClosingOriginalBinding} from './period-closing-original-index-contract.ts';
type Entry=ReturnType<typeof closingOriginalEntry>;
type Root=ReturnType<typeof readClosingOriginalRoot>;
type Indexed=Readonly<{root:Root;archives:readonly Readonly<Root['domains'][number]&{entries:readonly Entry[]}>[]}>;
const verified=new WeakMap<object,Indexed>();
export function verifiedPeriodClosing168OriginalIndex(value:unknown){const result=value&&typeof value==='object'?verified.get(value):undefined;require(result);return result;}
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_ORIGINAL_INDEX_REQUIRED');}
const frames=(error:unknown)=>[...String(error instanceof Error?error.stack:'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.ts:(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}));
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
function coverage(root:Root,archives:readonly Pick<Indexed['archives'][number],'domain'|'publishedCount'|'quarantineCount'|'entries'>[]){
 const expected=new Map(root.originals.objects.map(o=>[o.domain+':'+o.key,o])),seen=new Set<string>(),artifacts=new Set(root.pages.map(p=>p.artifact.key));let count=0;
 require(archives.length===3&&new Set(archives.map(a=>a.domain)).size===3);
 for(const archive of archives){let published=0,quarantine=0;for(const entry of archive.entries){const identity=archive.domain+':'+entry.source.key,known=expected.get(identity);require(!seen.has(identity)&&!artifacts.has(entry.artifact.key));seen.add(identity);artifacts.add(entry.artifact.key);require(++count<=100000);
  if(entry.retention==='published'){require(known&&isDeepStrictEqual(known,entry.publishedSource)&&known.byteSize===entry.source.byteSize&&known.sha256===entry.source.sha256);expected.delete(identity);published++;}else{require(!known&&entry.publishedSource===null);quarantine++;}
 }require(published===archive.publishedCount&&quarantine===archive.quarantineCount);}
 require(expected.size===0&&count===root.fileCount);
}
export function createPeriodClosing168OriginalIndexCapture(launch:RecoveryCaptureLauncher){
 const encrypt=createRecoveryFileEncryption(launch);
 return async(input:Readonly<{capture:unknown;archives:readonly unknown[];workspace:string;recipient:string;retainUntil:string}>,ports:Readonly<{attempt:Pick<Awaited<ReturnType<typeof createRecoveryAttempt>>,'view'|'publish'>;vault:Pick<ReturnType<typeof createRecoveryVault>,'publishEncryptedFile'>}>,signal:AbortSignal)=>{
  try{
   signal.throwIfAborted();const source=periodClosing168OriginalContext(input.capture),archives=[...input.archives].map(verifiedPeriodClosing168RetainedArchive),state=ports.attempt.view();require(source&&!state.reviewRequired&&archives.length===3&&new Set(archives.map(a=>a.domain)).size===3&&archives.every(a=>a.capture===input.capture&&a.snapshotId===source.snapshotId&&a.pointId===state.header.pointId)&&state.header.sourceSchemaVersion===167&&state.header.businessId===source.businessId&&state.header.migrationRegistrySha256===ownerWorkspace167SourceProfile.migrationRegistrySha256);
   const request=Object.freeze({...input}),binding=closingOriginalBinding({pointId:state.header.pointId,businessId:source.businessId,snapshotId:source.snapshotId,appReleaseId:state.header.appReleaseId,baseSchemaVersion:167,baseMigrationRegistrySha256:state.header.migrationRegistrySha256,candidateVersion:168,databaseCiphertextSha256:source.databaseCiphertextSha256,inventoryCiphertextSha256:source.inventoryCiphertextSha256}),until=Date.parse(request.retainUntil);require(Number.isFinite(until)&&new Date(until).toISOString()===request.retainUntil&&until>=Date.now()+7*86400000&&until<=Date.now()+500*86400000);
   async function publish(bytes:Buffer){
    try{signal.throwIfAborted();require(!ports.attempt.view().reviewRequired);const encrypted=(await encrypt({workspace:request.workspace,recipient:request.recipient,bytes},signal)).forRecoveryTools();require(encrypted.plaintext.byteSize===bytes.length&&encrypted.plaintext.sha256===sha(bytes));const artifactId=randomUUID(),artifact=closingOriginalArtifact(await ports.attempt.publish({artifactId,purpose:'manifest',byteSize:encrypted.ciphertext.byteSize,sha256:encrypted.ciphertext.sha256,retainUntil:request.retainUntil},encrypted.path,ports.vault,signal),binding.pointId);require(artifact.key==='recovery/'+binding.pointId+'/artifacts/'+artifactId+'.age'&&artifact.byteSize===encrypted.ciphertext.byteSize&&artifact.sha256===encrypted.ciphertext.sha256&&artifact.retainUntil===request.retainUntil);await unlink(encrypted.path);return Object.freeze({artifact,plaintext:encrypted.plaintext});}finally{bytes.fill(0);}
   }
   const groups=archives.map(a=>{const data=(input.archives.find(v=>verifiedPeriodClosing168RetainedArchive(v).domain===a.domain) as {forRecoveryTools:()=>{observedAt:string;stability:unknown;publishedCount:number;quarantineCount:number}}).forRecoveryTools();return{domain:a.domain,observedAt:data.observedAt,stability:data.stability,publishedCount:data.publishedCount,quarantineCount:data.quarantineCount};}),pages:{ordinal:number;domain:string;entryCount:number;artifact:RecoveryVaultArtifact;plaintext:Readonly<{byteSize:number;sha256:string}>}[]=[],normalized=archives.map(a=>({...groups.find(d=>d.domain===a.domain)!,entries:a.entries.map(e=>closingOriginalEntry(e,binding.pointId))}));let fileCount=0;
   const provisional={schemaVersion:1,profile:'crest.period-closing168-original-index.v1',binding,originals:source.originals,domains:groups,pages:[],fileCount:0,normalRecoveryAdmission:false,completeBackup:false};
   // Validate published coverage before the first index publication. Domain
   // totals are restored after this temporary zero-page contract check.
   const shape=readClosingOriginalRoot(JSON.stringify({...provisional,domains:groups.map(g=>({...g,publishedCount:0,quarantineCount:0}))}),binding);coverage({...shape,fileCount:normalized.reduce((n,a)=>n+a.entries.length,0)},normalized);
   for(const archive of normalized){let entries:Entry[]=[],bytes=0;
    async function flush(){if(!entries.length)return;const ordinal=pages.length+1,payload=Buffer.from(JSON.stringify({schemaVersion:1,profile:'crest.period-closing168-original-page.v1',pointId:binding.pointId,snapshotId:binding.snapshotId,ordinal,domain:archive.domain,entries})+'\n');require(payload.length<=16777216);const sealed=await publish(payload);pages.push({ordinal,domain:archive.domain,entryCount:entries.length,...sealed});fileCount+=entries.length;entries=[];bytes=0;}
    for(const entry of archive.entries){const size=Buffer.byteLength(JSON.stringify(entry))+1;require(size<=1048576);if(bytes+size>16773120)await flush();entries.push(entry);bytes+=size;}await flush();
   }
   const bytes=Buffer.from(JSON.stringify({...provisional,pages,fileCount})+'\n');require(bytes.length<=26214400);const root=readClosingOriginalRoot(bytes.toString('utf8'),binding);coverage(root,normalized);const sealed=await publish(bytes);require(!ports.attempt.view().reviewRequired);return Object.freeze({forRecoveryTools:()=>Object.freeze({binding,...sealed,pageCount:pages.length,fileCount,normalRecoveryAdmission:false as const,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_ORIGINAL_INDEX_PRIVATE');}});
  }catch(error){
   // eslint-disable-next-line preserve-caught-error -- Archive errors may contain private metadata; retain source locations only.
   throw Error('PERIOD_CLOSING_ORIGINAL_INDEX_REQUIRED',{cause:{sourceFrames:frames(error)}});
  }
 };
}
export function createPeriodClosing168OriginalIndexRestore(launch:RecoveryCaptureLauncher){
 const restore=createRecoveryArtifactRestore(launch);
 return async(input:Readonly<{binding:ClosingOriginalBinding;artifact:RecoveryVaultArtifact;plaintext:Readonly<{byteSize:number;sha256:string}>;workspace:string;identityFile:string}>,vault:Pick<ReturnType<typeof createRecoveryVault>,'retrieveEncryptedFile'>,external:AbortSignal)=>{
  const signal=AbortSignal.any([external,AbortSignal.timeout(3600000)]);
  try{
   const request=Object.freeze({...input,binding:closingOriginalBinding(input.binding),plaintext:closingOriginalPlaintext(input.plaintext,26214400),artifact:closingOriginalArtifact(input.artifact,input.binding.pointId)});
   async function read(artifact:RecoveryVaultArtifact,plaintext:Readonly<{byteSize:number;sha256:string}>){const recovered=(await restore({kind:'file_index',artifact,plaintext,workspace:request.workspace,identityFile:request.identityFile},vault,signal)).forRecoveryTools();try{const bytes=await readFile(recovered.path);try{require(bytes.length===plaintext.byteSize&&sha(bytes)===plaintext.sha256);const text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return text;}finally{bytes.fill(0);}}finally{await unlink(recovered.path);}}
   const root=readClosingOriginalRoot(await read(request.artifact,request.plaintext),request.binding),entries=new Map(root.domains.map(d=>[d.domain,[] as Entry[]]));require(!root.pages.some(p=>p.artifact.key===request.artifact.key));
   for(const page of root.pages)for(const entry of readClosingOriginalPage(await read(page.artifact,page.plaintext),root,page))entries.get(page.domain)!.push(entry);const archives=Object.freeze(root.domains.map(d=>Object.freeze({...d,entries:Object.freeze(entries.get(d.domain)!)})));coverage(root,archives);require(!archives.some(a=>a.entries.some(e=>e.artifact.key===request.artifact.key)));
   const value=Object.freeze({forRecoveryTools:()=>Object.freeze({binding:root.binding,pageCount:root.pages.length,fileCount:root.fileCount,authenticatedIndex:true as const,normalRecoveryAdmission:false as const,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_ORIGINAL_INDEX_PRIVATE');}});verified.set(value,Object.freeze({root,archives}));return value;
  }catch(error){
   // eslint-disable-next-line preserve-caught-error -- Archive errors may contain private metadata; retain source locations only.
   throw Error('PERIOD_CLOSING_ORIGINAL_INDEX_RESTORE_REQUIRED',{cause:{sourceFrames:frames(error)}});
  }
 };
}
