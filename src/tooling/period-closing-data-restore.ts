import 'server-only';
import {readFile,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from './recovery-json.ts';
import {periodClosingObservationSource} from './period-closing-observation-source.ts';
import {createRecoveryArtifactRestore} from './recovery-database-capture.ts';
import type {RecoveryCaptureLauncher} from './recovery-database-capture.ts';
import {createPeriodClosing168OriginalIndexRestore,verifiedPeriodClosing168OriginalIndex} from './period-closing-original-index.ts';
import {closingOriginalBinding,closingOriginalPlaintext} from './period-closing-original-index-contract.ts';
import {periodClosing168IndexedArchives} from './recovery-retained-archive.ts';
import {createPeriodClosing168ObjectRestore} from './owner-custody-object-restore.ts';

type IndexInput=Parameters<ReturnType<typeof createPeriodClosing168OriginalIndexRestore>>[0];
type ArtifactInput=Pick<Parameters<ReturnType<typeof createRecoveryArtifactRestore>>[0],'artifact'|'plaintext'>;
type Input=Readonly<{index:IndexInput;database:ArtifactInput;metadata:ArtifactInput;observation:ArtifactInput}>;
type PreparedFiles=Awaited<ReturnType<ReturnType<typeof createPeriodClosing168ObjectRestore>>>;
const prepared=new WeakMap<object,Readonly<{binding:IndexInput['binding'];database:ArtifactInput['plaintext'];metadata:ArtifactInput['plaintext'];observation:ArtifactInput['plaintext'];databasePath:string;metadataPath:string;observationPath:string;artifactKeys:readonly string[];objects:PreparedFiles}>>();
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_DATA_RESTORE_REQUIRED');}
function row(value:unknown){require(value&&typeof value==='object'&&!Array.isArray(value));return value as Record<string,unknown>;}
export function verifiedPeriodClosing168PreparedData(value:unknown){const result=value&&typeof value==='object'?prepared.get(value):undefined;require(result);return result;}

// Authenticates a saved data set, without installing a database or activating
// the application. Expected receipts must come from trusted recovery custody.
export function createPeriodClosing168DataRestore(launch:RecoveryCaptureLauncher){
 const restore=createRecoveryArtifactRestore(launch),indexRestore=createPeriodClosing168OriginalIndexRestore(launch),objectsRestore=createPeriodClosing168ObjectRestore(launch);
 return async(input:Input,vault:Parameters<ReturnType<typeof createRecoveryArtifactRestore>>[1],external:AbortSignal)=>{
  const signal=AbortSignal.any([external,AbortSignal.timeout(3600000)]),paths:string[]=[];let complete=false,stage='receipt';
  try{
   // Seal every receipt before the first await. The database has the existing
   // 1GiB bound; inventory and observation retain the existing 8MiB bound.
   const binding=closingOriginalBinding(input.index.binding),index=Object.freeze({...input.index,binding,artifact:Object.freeze({...input.index.artifact}),plaintext:Object.freeze({...input.index.plaintext})});
   function descriptor(value:ArtifactInput,maximum:number){
    require(exact(value,['artifact','plaintext']));const artifact=row(value.artifact);
    require(exact(artifact,['key','versionId','byteSize','sha256','retainUntil'])&&typeof artifact.key==='string'&&new RegExp(`^recovery/${binding.pointId}/artifacts/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\\.age$`).test(artifact.key)&&typeof artifact.versionId==='string'&&artifact.versionId.length>0&&artifact.versionId.length<=1024&&artifact.versionId!=='null'&&!/[\s\p{Cc}]/u.test(artifact.versionId)&&Number.isSafeInteger(artifact.byteSize)&&Number(artifact.byteSize)>0&&Number(artifact.byteSize)<=1073741824&&typeof artifact.sha256==='string'&&/^[a-f0-9]{64}$/.test(artifact.sha256)&&typeof artifact.retainUntil==='string'&&Number.isFinite(Date.parse(artifact.retainUntil))&&new Date(artifact.retainUntil).toISOString()===artifact.retainUntil);
    return Object.freeze({artifact:Object.freeze({...value.artifact}),plaintext:closingOriginalPlaintext(value.plaintext,maximum)});
   }
   const database=descriptor(input.database,1073741824),metadata=descriptor(input.metadata,8388608),observation=descriptor(input.observation,8388608);
   require(database.artifact.sha256===binding.databaseCiphertextSha256&&metadata.artifact.sha256===binding.inventoryCiphertextSha256&&new Set([index.artifact.key,database.artifact.key,metadata.artifact.key,observation.artifact.key]).size===4);
   async function recover(kind:'database'|'metadata',value:ArtifactInput){const file=(await restore({...value,kind,workspace:index.workspace,identityFile:index.identityFile},vault,signal)).forRecoveryTools();paths.push(file.path);return file;}
   async function json(value:ArtifactInput){const file=await recover('metadata',value),bytes=await readFile(file.path);try{require(bytes.length===value.plaintext.byteSize&&createHash('sha256').update(bytes).digest('hex')===value.plaintext.sha256);const text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return row(parseRecoveryJson(text));}finally{bytes.fill(0);}}
   stage='controls';const meta=await json(metadata),observed=await json(observation);
   require(exact(meta,['profile','databaseInventory','originalInventory','financialControls'])&&meta.profile==='crest.private-database-recovery-metadata.v2');
   const inventory=row(meta.databaseInventory),financial=row(meta.financialControls);
   periodClosingObservationSource(observed);
   require(inventory.snapshotId===binding.snapshotId&&financial.snapshotId===binding.snapshotId&&observed.candidateVersion===168&&observed.registeredSourceSchemaVersion===167&&observed.snapshotId===binding.snapshotId&&observed.catalogRegistered===false&&observed.normalRecoveryAdmission===false&&observed.completeBackup===false&&isDeepStrictEqual(observed.databaseCiphertext,{byteSize:database.artifact.byteSize,sha256:database.artifact.sha256})&&isDeepStrictEqual(observed.inventoryCiphertext,{byteSize:metadata.artifact.byteSize,sha256:metadata.artifact.sha256}));
   stage='index';const authenticated=await indexRestore(index,vault,signal),saved=verifiedPeriodClosing168OriginalIndex(authenticated);
   stage='inventory';require(isDeepStrictEqual(meta.originalInventory,saved.root.originals));
   // No index page or file may alias the database or control artifacts.
   const reserved=new Set([database.artifact.key,metadata.artifact.key,observation.artifact.key]);
   require(!saved.root.pages.some(p=>reserved.has(p.artifact.key))&&!saved.archives.some(a=>a.entries.some(e=>reserved.has(e.artifact.key))));
   require(paths[0]&&paths[1]);const metadataPath=paths[0],observationPath=paths[1];
   stage='database';const db=await recover('database',database);stage='objects';const objects=await objectsRestore({capture:authenticated,archives:periodClosing168IndexedArchives(authenticated),workspace:index.workspace,identityFile:index.identityFile},vault,signal);
   const result=Object.freeze({forRecoveryTools:()=>Object.freeze({binding,databaseAuthenticated:true as const,metadataAuthenticated:true as const,observationAuthenticated:true as const,filesAuthenticated:true as const,databaseApplied:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const}),toJSON():never{throw Error('PERIOD_CLOSING_DATA_RESTORE_PRIVATE');}});
   prepared.set(result,Object.freeze({binding,database:database.plaintext,metadata:metadata.plaintext,observation:observation.plaintext,databasePath:db.path,metadataPath,observationPath,artifactKeys:Object.freeze([index.artifact.key,...reserved,...saved.root.pages.map(p=>p.artifact.key),...saved.archives.flatMap(a=>a.entries.map(e=>e.artifact.key))]),objects}));complete=true;return result;
  }catch(error){
   const nested=error instanceof Error?error.cause as {sourceFrames?:unknown}:undefined;
   // eslint-disable-next-line preserve-caught-error -- Recovery failures retain fixed stages and source locations only.
   throw Error('PERIOD_CLOSING_DATA_RESTORE_REQUIRED',{cause:{stage,sourceFrames:[...String(error instanceof Error?error.stack:'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])})).concat(Array.isArray(nested?.sourceFrames)?nested.sourceFrames.filter(v=>v&&typeof v==='object'&&typeof v.module==='string'&&/^[a-z][a-z0-9-]+$/.test(v.module)&&Number.isSafeInteger(v.line)).map(v=>({module:v.module,line:v.line})):[])}});
  }finally{if(!complete)await Promise.allSettled(paths.map(path=>unlink(path)));}
 };
}
