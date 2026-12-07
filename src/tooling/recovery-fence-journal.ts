// Operator-only Linux incident history. Provision its private directory on
// independently retained storage; this code cannot establish physical custody.
import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import type {FileHandle} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import type {RecoveryFenceIntent} from './recovery-restored-fence.ts';
import type {RecoveryRuntimeFenceIntent} from './recovery-runtime-fence.ts';

type Identity=Readonly<{incidentId:string;operationId:string;pointId:string}>;
type Header=Readonly<Identity&{profile:'crest.recovery-fence-journal.v1';createdAt:string;authorizationEvidenceSha256:string}>;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,sha=/^[a-f0-9]{64}$/,maximum=4*1024*1024;
const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
const encode=(value:unknown)=>JSON.stringify(value)+'\n';
export class RecoveryFenceJournalError extends Error{constructor(){super('RECOVERY_FENCE_JOURNAL_REVIEW_REQUIRED');this.name='RecoveryFenceJournalError';}}
export type RecoveryRuntimeFenceReceipt=Readonly<{profile:'crest.recovery-runtime-fence-receipt.v1';incidentId:string;operationId:string;pointId:string;authorizationEvidenceSha256:string;database:string;endpoint:string;intentSha256:string;disabledSha256:string;drainedSha256:string}>;
function require(value:unknown):asserts value{if(!value)throw new RecoveryFenceJournalError();}
function fields(value:unknown,keys:readonly string[]):asserts value is Record<string,unknown>{require(value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...keys].sort().join(','));}
function identity(value:unknown):Identity{fields(value,['incidentId','operationId','pointId']);require(typeof value.incidentId==='string'&&uuid.test(value.incidentId)&&typeof value.operationId==='string'&&uuid.test(value.operationId)&&typeof value.pointId==='string'&&uuid.test(value.pointId));return Object.freeze({incidentId:value.incidentId,operationId:value.operationId,pointId:value.pointId});}
function same(a:Identity,b:Identity){require(a.incidentId===b.incidentId&&a.operationId===b.operationId&&a.pointId===b.pointId);}
function header(value:unknown):Header{
 fields(value,['profile','createdAt','incidentId','operationId','pointId','authorizationEvidenceSha256']);
 require(value.profile==='crest.recovery-fence-journal.v1'&&typeof value.createdAt==='string'&&Number.isFinite(Date.parse(value.createdAt))&&new Date(value.createdAt).toISOString()===value.createdAt&&typeof value.authorizationEvidenceSha256==='string'&&sha.test(value.authorizationEvidenceSha256));
 return Object.freeze({profile:value.profile,createdAt:value.createdAt,...identity({incidentId:value.incidentId,operationId:value.operationId,pointId:value.pointId}),authorizationEvidenceSha256:value.authorizationEvidenceSha256});
}
function intent(value:unknown):RecoveryFenceIntent{
 fields(value,['profile','incidentId','operationId','pointId','endpoint','authorities','ownerCount','sessionCount']);
 require(value.profile==='crest.restored-write-fence.v1'&&typeof value.endpoint==='string'&&sha.test(value.endpoint)&&Array.isArray(value.authorities)&&value.authorities.length>0&&value.authorities.length<=10000&&Number.isSafeInteger(value.ownerCount)&&(value.ownerCount as number)>0&&(value.ownerCount as number)<=10000&&Number.isSafeInteger(value.sessionCount)&&(value.sessionCount as number)>=0&&(value.sessionCount as number)<=100000);
 const businesses=new Set<string>(),epochs=new Set<string>();let previous='';
 const authorities=Object.freeze(value.authorities.map(row=>{
  fields(row,['businessId','previousEpoch','newEpoch','previousVersion']);require(typeof row.businessId==='string'&&uuid.test(row.businessId)&&row.businessId>previous&&!businesses.has(row.businessId)&&typeof row.previousEpoch==='string'&&uuid.test(row.previousEpoch)&&typeof row.newEpoch==='string'&&uuid.test(row.newEpoch)&&row.newEpoch!==row.previousEpoch&&!epochs.has(row.newEpoch)&&typeof row.previousVersion==='string'&&/^[1-9][0-9]{0,18}$/.test(row.previousVersion)&&BigInt(row.previousVersion)<9223372036854775807n);
  previous=row.businessId;businesses.add(row.businessId);epochs.add(row.newEpoch);return Object.freeze({businessId:row.businessId,previousEpoch:row.previousEpoch,newEpoch:row.newEpoch,previousVersion:row.previousVersion});
 }));
 return Object.freeze({profile:value.profile,...identity({incidentId:value.incidentId,operationId:value.operationId,pointId:value.pointId}),endpoint:value.endpoint,authorities,ownerCount:value.ownerCount as number,sessionCount:value.sessionCount as number});
}
function parse(text:string):unknown{require(Buffer.byteLength(text)<=maximum&&text.endsWith('\n'));const value:unknown=JSON.parse(text);require(encode(value)===text);return value;}
async function directory(path:string){require(process.platform==='linux'&&isAbsolute(path)&&!path.includes('\0'));const root=await open(path,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{const info=await root.stat();require(info.isDirectory()&&(info.mode&0o077)===0&&info.uid===process.getuid!());return root;}catch{await root.close();throw new RecoveryFenceJournalError();}}
function path(root:FileHandle,name:string){return `/proc/self/fd/${root.fd}/${name}`;}
async function read(root:FileHandle,name:string,optional=false){
 let file:FileHandle|undefined;
 try{
  try{file=await open(path(root,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}catch(error){if(optional&&(error as NodeJS.ErrnoException).code==='ENOENT')return null;throw error;}
  const before=await file.stat();require(before.isFile()&&before.nlink===1&&before.uid===process.getuid!()&&(before.mode&0o077)===0&&before.size>0&&before.size<=maximum);
  const bytes=Buffer.alloc(before.size);let offset=0;while(offset<bytes.length){const next=await file.read(bytes,offset,bytes.length-offset,offset);require(next.bytesRead>0);offset+=next.bytesRead;}require((await file.read(Buffer.alloc(1),0,1,offset)).bytesRead===0);
  const after=await file.stat();require(after.size===before.size&&after.mtimeMs===before.mtimeMs&&after.ctimeMs===before.ctimeMs&&after.nlink===1&&(after.mode&0o077)===0&&after.uid===before.uid);
  const text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return text;
 }finally{await file?.close();}
}
async function persist(root:FileHandle,name:string,value:unknown,signal:AbortSignal){
 signal.throwIfAborted();const text=encode(value);require(Buffer.byteLength(text)<=maximum);const file=await open(path(root,name),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{await file.writeFile(text,'utf8');await file.sync();}finally{await file.close();}
 await root.sync();signal.throwIfAborted();return text;
}

export async function createRecoveryFenceJournal(directoryPath:string,input:Identity&{authorizationEvidenceSha256:string},signal:AbortSignal){
 let root:FileHandle|undefined;
 try{
  signal.throwIfAborted();const initial=header({profile:'crest.recovery-fence-journal.v1',createdAt:new Date().toISOString(),...identity({incidentId:input.incidentId,operationId:input.operationId,pointId:input.pointId}),authorizationEvidenceSha256:input.authorizationEvidenceSha256});root=await directory(directoryPath);const anchor=root,prefix=initial.operationId;
  // The exclusive header is a permanent reservation, never stolen or removed,
  // including after partial write, cancellation, process death or successful use.
  const headerText=await persist(anchor,prefix+'.reserved.json',initial,signal);let active=false,closed=false,failed=false,intentText:string|undefined,committed=false;
  const guard=()=>require(!active&&!closed&&!failed);
  return Object.freeze({
   async recordIntent(value:RecoveryFenceIntent,external:AbortSignal){guard();active=true;try{require(!intentText&&!committed);const copy=intent(value);same(copy,initial);require(await read(anchor,prefix+'.reserved.json')===headerText);intentText=await persist(anchor,prefix+'.intent.json',{profile:'crest.recovery-fence-intent.v1',headerSha256:hash(headerText),intent:copy},external);}catch{failed=true;throw new RecoveryFenceJournalError();}finally{active=false;}},
   async recordCommitted(value:Identity,external:AbortSignal){guard();active=true;try{same(identity(value),initial);require(intentText&&!committed&&await read(anchor,prefix+'.reserved.json')===headerText&&await read(anchor,prefix+'.intent.json')===intentText);await persist(anchor,prefix+'.committed.json',{profile:'crest.recovery-fence-commit.v1',headerSha256:hash(headerText),intentSha256:hash(intentText),...identity(value),committedAt:new Date().toISOString()},external);committed=true;}catch{failed=true;throw new RecoveryFenceJournalError();}finally{active=false;}},
   async close(){require(!active);if(closed)return;closed=true;await anchor.close();},
   toJSON():never{throw new RecoveryFenceJournalError();}
  });
 }catch{await root?.close().catch(()=>{});throw new RecoveryFenceJournalError();}
}

export async function inspectRecoveryFenceJournal(directoryPath:string,expected:Identity,signal:AbortSignal){
 let root:FileHandle|undefined;
 try{
  signal.throwIfAborted();const target=identity(expected);root=await directory(directoryPath);const prefix=target.operationId,headerText=await read(root,prefix+'.reserved.json');require(headerText);const initial=header(parse(headerText));same(initial,target);require(encode(initial)===headerText);
  const intentText=await read(root,prefix+'.intent.json',true),commitText=await read(root,prefix+'.committed.json',true);let planned:RecoveryFenceIntent|null=null;
  if(intentText){const record=parse(intentText);fields(record,['profile','headerSha256','intent']);require(record.profile==='crest.recovery-fence-intent.v1'&&record.headerSha256===hash(headerText));planned=intent(record.intent);same(planned,target);require(encode({profile:record.profile,headerSha256:record.headerSha256,intent:planned})===intentText);}
  if(commitText){require(intentText&&planned);const record=parse(commitText);fields(record,['profile','headerSha256','intentSha256','incidentId','operationId','pointId','committedAt']);require(record.profile==='crest.recovery-fence-commit.v1'&&record.headerSha256===hash(headerText)&&record.intentSha256===hash(intentText)&&typeof record.committedAt==='string'&&Number.isFinite(Date.parse(record.committedAt))&&new Date(record.committedAt).toISOString()===record.committedAt);same(identity({incidentId:record.incidentId,operationId:record.operationId,pointId:record.pointId}),target);}
  signal.throwIfAborted();return Object.freeze({profile:'crest.recovery-fence-journal-inspection.v1' as const,identity:target,authorizationEvidenceSha256:initial.authorizationEvidenceSha256,intent:planned,headerSha256:hash(headerText),intentSha256:intentText?hash(intentText):null,commitSha256:commitText?hash(commitText):null,databaseCommitAcknowledged:commitText!==null,outcomeReviewRequired:commitText===null,ownerAuthorizationVerified:false as const,independentCustodyVerified:false as const,databaseStateVerified:false as const,reopenAuthorized:false as const});
 }catch{throw new RecoveryFenceJournalError();}finally{await root?.close().catch(()=>{});}
}

// Separate record profiles: original restored-write-fence files are unchanged.
export async function createRecoveryRuntimeFenceHistory(directoryPath:string,input:RecoveryRuntimeFenceIntent,signal:AbortSignal){
 let root:FileHandle|undefined;
 try{
  fields(input,['profile','incidentId','operationId','pointId','authorizationEvidenceSha256','database','endpoint','recordedAt','logins']);require(input.profile==='crest.recovery-runtime-fence-intent.v1'&&uuid.test(input.incidentId)&&uuid.test(input.operationId)&&uuid.test(input.pointId)&&sha.test(input.authorizationEvidenceSha256)&&sha.test(input.endpoint)&&Array.isArray(input.logins)&&input.logins.length>0&&input.logins.length<=64);
  require(typeof input.database==='string'&&input.database.length>0&&input.database.length<=63&&!/[\p{Cc}\p{Cf}]/u.test(input.database)&&typeof input.recordedAt==='string'&&Number.isFinite(Date.parse(input.recordedAt))&&new Date(input.recordedAt).toISOString()===input.recordedAt);
  const names=new Set<string>();for(const row of input.logins){fields(row,['name','capability','oid']);require(typeof row.name==='string'&&/^crest_[a-z0-9_]{1,57}$/.test(row.name)&&!names.has(row.name)&&typeof row.capability==='string'&&/^crest_(?:web|finance_preview|export|custody_photo_dispatch|supplier_bill_document_worker|legacy_contact_dispatch|calendar_oauth|calendar_dispatch)$/.test(row.capability)&&Number.isSafeInteger(row.oid)&&(row.oid as number)>0&&(row.oid as number)<=4294967295);names.add(row.name);}
  const original=JSON.parse(JSON.stringify(input)) as RecoveryRuntimeFenceIntent;root=await directory(directoryPath);const anchor=root,prefix=original.operationId,initial=await persist(anchor,prefix+'.runtime-intent.json',original,signal);let disabled:string|undefined,drainedText:string|undefined,drained=false,closed=false,busy=false,failed=false;
  const guard=()=>require(!busy&&!closed&&!failed);
  return Object.freeze({
   async recordDisabled(external:AbortSignal){guard();busy=true;try{require(!disabled&&!drained&&await read(anchor,prefix+'.runtime-intent.json')===initial);disabled=await persist(anchor,prefix+'.runtime-disabled.json',{profile:'crest.recovery-runtime-disabled.v1',operationId:original.operationId,intentSha256:hash(initial),committedAt:new Date().toISOString()},external);}catch{failed=true;throw new RecoveryFenceJournalError();}finally{busy=false;}},
   async recordDrained(external:AbortSignal){guard();busy=true;try{require(disabled&&!drained&&await read(anchor,prefix+'.runtime-intent.json')===initial&&await read(anchor,prefix+'.runtime-disabled.json')===disabled);drainedText=await persist(anchor,prefix+'.runtime-drained.json',{profile:'crest.recovery-runtime-drained.v1',operationId:original.operationId,intentSha256:hash(initial),disabledSha256:hash(disabled),observedAt:new Date().toISOString()},external);drained=true;}catch{failed=true;throw new RecoveryFenceJournalError();}finally{busy=false;}},
   receipt(){guard();require(disabled&&drained&&drainedText);return readRecoveryRuntimeFenceReceipt({profile:'crest.recovery-runtime-fence-receipt.v1',incidentId:original.incidentId,operationId:original.operationId,pointId:original.pointId,authorizationEvidenceSha256:original.authorizationEvidenceSha256,database:original.database,endpoint:original.endpoint,intentSha256:hash(initial),disabledSha256:hash(disabled),drainedSha256:hash(drainedText)});},
   async close(){require(!busy);if(closed)return;closed=true;await anchor.close();}
  });
 }catch{await root?.close().catch(()=>{});throw new RecoveryFenceJournalError();}
}

export function readRecoveryRuntimeFenceReceipt(value:unknown):RecoveryRuntimeFenceReceipt{
 fields(value,['profile','incidentId','operationId','pointId','authorizationEvidenceSha256','database','endpoint','intentSha256','disabledSha256','drainedSha256']);require(value.profile==='crest.recovery-runtime-fence-receipt.v1'&&typeof value.incidentId==='string'&&uuid.test(value.incidentId)&&typeof value.operationId==='string'&&uuid.test(value.operationId)&&typeof value.pointId==='string'&&uuid.test(value.pointId)&&typeof value.database==='string'&&value.database.length>0&&value.database.length<=63&&!/[\p{Cc}\p{Cf}]/u.test(value.database));for(const key of ['authorizationEvidenceSha256','endpoint','intentSha256','disabledSha256','drainedSha256'])require(typeof value[key]==='string'&&sha.test(value[key] as string));return Object.freeze({...value}) as RecoveryRuntimeFenceReceipt;
}
// Expected fingerprints must be retained outside this journal. Hash chaining
// alone is not an independent authorization or custody attestation.
export async function inspectRecoveryRuntimeFenceHistory(directoryPath:string,input:unknown,signal:AbortSignal){
 let root:FileHandle|undefined;
 try{
  signal.throwIfAborted();const expected=readRecoveryRuntimeFenceReceipt(input);root=await directory(directoryPath);const initial=await read(root,expected.operationId+'.runtime-intent.json'),disabledText=await read(root,expected.operationId+'.runtime-disabled.json'),drainedText=await read(root,expected.operationId+'.runtime-drained.json');require(initial&&disabledText&&drainedText&&hash(initial)===expected.intentSha256&&hash(disabledText)===expected.disabledSha256&&hash(drainedText)===expected.drainedSha256);
  const value=parse(initial);fields(value,['profile','incidentId','operationId','pointId','authorizationEvidenceSha256','database','endpoint','recordedAt','logins']);require(value.profile==='crest.recovery-runtime-fence-intent.v1'&&value.incidentId===expected.incidentId&&value.operationId===expected.operationId&&value.pointId===expected.pointId&&value.authorizationEvidenceSha256===expected.authorizationEvidenceSha256&&value.database===expected.database&&value.endpoint===expected.endpoint&&typeof value.recordedAt==='string'&&Number.isFinite(Date.parse(value.recordedAt))&&new Date(value.recordedAt).toISOString()===value.recordedAt&&Array.isArray(value.logins)&&value.logins.length>0&&value.logins.length<=64);
  const names=new Set<string>(),oids=new Set<number>(),logins=value.logins.map(row=>{fields(row,['name','capability','oid']);require(typeof row.name==='string'&&/^crest_[a-z0-9_]{1,57}$/.test(row.name)&&!names.has(row.name)&&typeof row.capability==='string'&&/^crest_(?:web|finance_preview|export|custody_photo_dispatch|supplier_bill_document_worker|legacy_contact_dispatch|calendar_oauth|calendar_dispatch)$/.test(row.capability)&&Number.isSafeInteger(row.oid)&&Number(row.oid)>0&&Number(row.oid)<=4294967295&&!oids.has(row.oid as number));names.add(row.name);oids.add(row.oid as number);return Object.freeze({...row});});
  const disabled=parse(disabledText),drained=parse(drainedText);fields(disabled,['profile','operationId','intentSha256','committedAt']);fields(drained,['profile','operationId','intentSha256','disabledSha256','observedAt']);require(disabled.profile==='crest.recovery-runtime-disabled.v1'&&disabled.operationId===expected.operationId&&disabled.intentSha256===expected.intentSha256&&drained.profile==='crest.recovery-runtime-drained.v1'&&drained.operationId===expected.operationId&&drained.intentSha256===expected.intentSha256&&drained.disabledSha256===expected.disabledSha256);for(const instant of [disabled.committedAt,drained.observedAt])require(typeof instant==='string'&&Number.isFinite(Date.parse(instant))&&new Date(instant).toISOString()===instant);
  signal.throwIfAborted();return Object.freeze({receipt:expected,intent:Object.freeze({...value,logins:Object.freeze(logins)}) as unknown as RecoveryRuntimeFenceIntent});
 }catch{throw new RecoveryFenceJournalError();}finally{await root?.close().catch(()=>{});}
}
