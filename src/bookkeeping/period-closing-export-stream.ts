import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {compareSourceKeys} from '../security/current-business-source.ts';
import {captureHeldOwnerCandidateSource,formatHeldClosingBaseSourceFiles} from './held-owner-source.ts';
import {periodClosingSource,periodClosingSourceTypes} from './period-closing-source-columns.ts';
import {verifyPeriodClosingCandidateSource} from './period-closing-source.ts';
import {formatClosingBaseVolumes} from './period-closing-base-volumes.ts';
import {formatPeriodClosingSourcePart} from './period-closing-export-part.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
type Volume=Readonly<{manifest:string;files:Readonly<Record<string,Uint8Array>>}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_STREAM_REQUIRED');}
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
// Caller owns one repeatable-read/read-only transaction and a PRIVATE staging
// sink. Promote nothing unless this function and the transaction both succeed.
// Failure/cancellation deliberately produces no completed root manifest.
export async function writePeriodClosingSourceVolumes(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void,appReleaseId:string,write:(name:string,volume:Volume)=>Promise<void>){
 const envelope=await captureHeldOwnerCandidateSource('closingBase',businessId,query,check),data=envelope.forRecoveryTools(),added=data.sources.at(-1)!;
 require(added.source===periodClosingSource.source&&added.rows.length===0&&isDeepStrictEqual(added.types,periodClosingSourceTypes)&&isDeepStrictEqual(added.primaryKey,['id']));
 const volumes:{name:string;manifestSha256:string}[]=[];
 async function emit(name:string,volume:Volume){check();await write(name,volume);check();volumes.push({name,manifestSha256:sha(volume.manifest)});}
 // Formatting the base preserves all declared columns and the empty closing
 // table schema. The root index requires the separately verified close parts.
 for(const volume of formatClosingBaseVolumes(formatHeldClosingBaseSourceFiles(envelope,appReleaseId)))await emit(volume.name,volume);
 const baseVolumeCount=volumes.length;
 async function* rows():AsyncGenerator<Row>{
  let cursor:string[]|null=null;
  for(;;){
   check();const result=await query('SELECT crest_commands.business_source_page_period_closing168($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page',[businessId,periodClosingSource.source,data.snapshotToken,cursor,1]);check();require(result.length===1&&exact(result[0],['page']));const page=result[0].page;
   require(exact(page,['schemaVersion','businessId','source','snapshotToken','observedAt','columns','types','primaryKey','rows','nextCursor'])&&page.schemaVersion===1&&page.businessId===businessId&&page.source===periodClosingSource.source&&page.snapshotToken===data.snapshotToken&&page.observedAt===data.observedAt&&isDeepStrictEqual(page.columns,periodClosingSource.columns)&&isDeepStrictEqual(page.types,periodClosingSourceTypes)&&isDeepStrictEqual(page.primaryKey,['id'])&&Array.isArray(page.rows)&&page.rows.length<=1);
   let key:string[]|null=null;
   for(const value of page.rows){require(exact(value,periodClosingSource.columns)&&value.business_id===businessId&&Object.values(value).every(v=>typeof v==='string'&&!v.includes('\0')&&Buffer.from(v).toString('utf8')===v));key=[value.id as string];require(cursor===null||compareSourceKeys(cursor,key)<0);yield Object.freeze({...value}) as Row;}
   if(page.nextCursor===null)return;
   require(key&&page.rows.length===1&&isDeepStrictEqual(page.nextCursor,key));cursor=key;
  }
 }
 const proof=await verifyPeriodClosingCandidateSource({...data,profile:'crest.period-closing-business-candidate.v1'},{rows:rows(),onVerifiedRow:async(row,ordinal)=>{const part=formatPeriodClosingSourcePart(data,{...added,rows:[row]},ordinal,appReleaseId);await emit(part.name,part);}});
 check();require(volumes.length===proof.closes+baseVolumeCount);
 const manifest=JSON.stringify({schemaVersion:3,profile:'crest.period-closing-source-volumes.v3',baseVolumeCount,appReleaseId,businessId,snapshotToken:data.snapshotToken,observedAt:data.observedAt,sourceCount:221,recordCount:data.recordCount+proof.closes,baseRecordCount:data.recordCount,closingRecordCount:proof.closes,volumes,allDeclaredBusinessRowsCaptured:true,retainedCloseLinksVerified:proof.retainedReportPlanAndAuditVerified,sourceComponentHistoryLinksVerified:proof.sourceComponentHistoryLinksVerified,normalRecoveryAdmission:false,completePortableExport:false,completeBackup:false})+'\n';
 require(Buffer.byteLength(manifest)<=33554432);return Object.freeze({manifest,proof});
}
