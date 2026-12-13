import {currentClosingExport173SourceProfile} from '../tooling/current-closing-export173-identity.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid} from '../customer/customer-contract.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from '../bookkeeping/held-owner-source.ts';
import {verifyPeriodClosingCandidateSource} from '../bookkeeping/period-closing-source.ts';
import {periodClosingSource} from '../bookkeeping/period-closing-source-columns.ts';
import {captureCurrentIdentitySource,formatCurrentIdentitySource} from './current-business-identity-source.ts';
import {captureCurrentSessionSource,formatCurrentSessionSource} from './current-business-session-source.ts';
import {captureCurrentProviderSource,formatCurrentProviderSource} from './current-business-provider-source.ts';
import {formatCurrentAttachmentInventory} from './current-attachment-inventory.ts';
import {createExportOriginalIndex} from './source-export-original-index.ts';
import type {CurrentBusinessRows} from './current-business-source.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
export type ClosingBusinessSourceCapture=Awaited<ReturnType<typeof captureClosingBusinessExportComponents>>;
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('CLOSING_BUSINESS_EXPORT_COMPONENTS_REQUIRED');}

// Caller owns the restricted export connection and one read-only repeatable-read
// transaction. This composes existing readers; it grants no database authority.
export async function captureClosingBusinessExportComponents(businessId:string,appReleaseId:string,query:Query,check:()=>void,normalRuntimeAdmission=false){
 try{
  require(customerUuid(businessId)&&/^[a-f0-9]{40}$/.test(appReleaseId)&&typeof normalRuntimeAdmission==='boolean'&&(!normalRuntimeAdmission||currentClosingExport173SourceProfile.registered));check();
  const envelope=await captureHeldOwnerCandidateSource('closing',businessId,query,check),source=envelope.forRecoveryTools();
  const proof=await verifyPeriodClosingCandidateSource(source);check();
  const identity=await captureCurrentIdentitySource(source,query,check);
  const sessions=await captureCurrentSessionSource(identity,source,query,check);
  const provider=await captureCurrentProviderSource(identity,source,query,check);check();
  const business=formatHeldOwnerCandidateSource('closing',envelope,appReleaseId);
  const identityFiles=formatCurrentIdentitySource(identity,source),sessionFiles=formatCurrentSessionSource(sessions,identity,source),providerFiles=formatCurrentProviderSource(provider,identity,source);
  // Closing adds no original-file kind. Reuse the fully verified preceding
  // inventory, retaining every older row, revision, reservation and attachment.
  const priorSources=source.sources.filter(row=>row.source!==periodClosingSource.source);
  const prior:CurrentBusinessRows={...source,profile:'crest.current-business-rows.v25',sources:priorSources,recordCount:priorSources.reduce((sum,row)=>sum+row.rows.length,0)};
  const attachments=formatCurrentAttachmentInventory(prior);
  const files:Record<string,Uint8Array>={};
  for(const component of [business.files,identityFiles.files,sessionFiles.files,providerFiles.files,attachments.files])for(const [rawName,bytes]of Object.entries(component)){
   const name=rawName==='neutral_reimport.sql'?'neutral_reimport.txt':rawName;
   require(/^[a-z][a-z0-9_]{0,79}\.(csv|json|txt|xlsx)$/.test(name)&&!Object.hasOwn(files,name)&&bytes.byteLength>0&&bytes.byteLength<=33554432);files[name]=bytes;
  }
  files['closing_business_component_manifest.json']=Buffer.from(business.manifest);
  const descriptors=Object.entries(files).map(([name,bytes])=>({name,bytes:bytes.byteLength,sha256:sha(bytes)}));
  const manifest=JSON.stringify({schemaVersion:1,profile:'crest.closing-business-export-components.v1',businessId,appReleaseId,snapshotToken:source.snapshotToken,observedAt:source.observedAt,businessSourceCount:source.sources.length,businessRecordCount:source.recordCount,identitySources:identity.sources.map(row=>row.source),identityRecordCount:identity.recordCount,sessionSource:sessions.source.source,sessionRecordCount:sessions.recordCount,providerSources:provider.sources.map(row=>row.source),providerRecordCount:provider.recordCount,files:descriptors,scope:'Complete declared closing business sources plus the existing business-scoped identity/session/provider components. Neutral reimport uses the original SQL bytes in neutral_reimport.txt. Private original bytes require the separately authorized original-file retrieval path.',financialHistoryVerified:true,normalRuntimeAdmission,completePortableExport:false,completeBackup:false})+'\n';
  require(descriptors.reduce((sum,file)=>sum+file.bytes,Buffer.byteLength(manifest))<=67108864);check();
  const value=Object.freeze({businessId,observedAt:source.observedAt,manifest,files:Object.freeze(files),originalIndex:createExportOriginalIndex(attachments.inventory,attachments.files['attachment_inventory.json']),proof});
  return Object.freeze({forClosingBusinessServer:()=>value,toJSON():never{throw Error('CLOSING_BUSINESS_EXPORT_COMPONENTS_PRIVATE');}});
 }catch{throw Error('CLOSING_BUSINESS_EXPORT_COMPONENTS_REQUIRED');}
}
