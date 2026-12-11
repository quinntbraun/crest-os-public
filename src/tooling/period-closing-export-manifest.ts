import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {periodClosingBusinessSourceInventory} from '../bookkeeping/period-closing-source-columns.ts';
import {parseRecoveryJson,parsePeriodClosingVolumeManifestJson} from './recovery-json.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_EXPORT_FILES_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const integer=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max;
const metadata=['source_dictionary.json','source_escape_map.json','business_records.xlsx','workbook_coverage.json','neutral_reimport.sql'];
type ExportFile=Readonly<{name:string;bytes:number;sha256:string;sourceName:string|null;offset:number}>;
type ClosingExportVolume=Readonly<{basePart:BasePart|null;businessId:string;appReleaseId:string;snapshotToken:string;observedAt:string;recordCount:number;closingId:string|null;files:readonly ExportFile[]}>;
export function parseClosingExportRoot(text:string){
 const r=parsePeriodClosingVolumeManifestJson(text);
 const multipart=typeof r==='object'&&r!==null&&'schemaVersion'in r&&r.schemaVersion===3;
 require(exact(r,[...(multipart?['baseVolumeCount']:[]),'schemaVersion','profile','appReleaseId','businessId','snapshotToken','observedAt','sourceCount','recordCount','baseRecordCount','closingRecordCount','volumes','allDeclaredBusinessRowsCaptured','retainedCloseLinksVerified','sourceComponentHistoryLinksVerified','normalRecoveryAdmission','completePortableExport','completeBackup'])&&((r.schemaVersion===1&&r.profile==='crest.period-closing-source-volumes.v1'&&r.sourceComponentHistoryLinksVerified===false)||(r.schemaVersion===2&&r.profile==='crest.period-closing-source-volumes.v2'&&r.sourceComponentHistoryLinksVerified===true)||(multipart&&r.profile==='crest.period-closing-source-volumes.v3'&&r.sourceComponentHistoryLinksVerified===true))&&typeof r.appReleaseId==='string'&&/^[a-f0-9]{40}$/.test(r.appReleaseId)&&customerUuid(r.businessId)&&hash(r.snapshotToken)&&customerInstant(r.observedAt)&&r.sourceCount===221&&integer(r.baseRecordCount,100000)&&integer(r.closingRecordCount,100000)&&r.recordCount===r.baseRecordCount+r.closingRecordCount&&r.allDeclaredBusinessRowsCaptured===true&&r.retainedCloseLinksVerified===true&&r.normalRecoveryAdmission===false&&r.completePortableExport===false&&r.completeBackup===false&&Array.isArray(r.volumes)&&r.volumes.length===r.closingRecordCount+(multipart&&integer(r.baseVolumeCount,4096)&&r.baseVolumeCount>=1?r.baseVolumeCount:1));
 const baseVolumeCount=multipart?r.baseVolumeCount as number:1;require(!multipart||(integer(r.baseVolumeCount,4096)&&r.baseVolumeCount>=1));
 const volumes=r.volumes.map((v,index)=>{require(exact(v,['name','manifestSha256'])&&v.name===(index===0?'base':index<baseVolumeCount?'base-'+String(index+1).padStart(8,'0'):'period-close-'+String(index-baseVolumeCount+1).padStart(8,'0'))&&hash(v.manifestSha256));return Object.freeze({name:v.name,manifestSha256:v.manifestSha256});});
 return Object.freeze({formatVersion:r.schemaVersion as 1|2|3,baseVolumeCount,sourceComponentHistoryLinksVerified:r.schemaVersion!==1,businessId:r.businessId,appReleaseId:r.appReleaseId,snapshotToken:r.snapshotToken,observedAt:r.observedAt,recordCount:r.recordCount,baseRecordCount:r.baseRecordCount,closingRecordCount:r.closingRecordCount,volumes:Object.freeze(volumes)});
}
export function parseClosingBaseFileIndex(text:string){return parseLegacyVolume(text,'base',true);}
export function parseClosingExportVolume(text:string,name:string){
 require(typeof text==='string'&&Buffer.byteLength(text)<=1048576);
 const value=parseRecoveryJson(text,1048576);
 if(exact(value,['schemaVersion','profile','ordinal','partCount','baseManifest','files'])&&value.profile==='crest.period-closing-base-files.v1')return parseBasePart(value,text,name);
 return parseLegacyVolume(text,name);
}
function parseLegacyVolume(text:string,name:string,logicalIndex=false):ClosingExportVolume{
 require(typeof text==='string'&&Buffer.byteLength(text)<=1048576);const v=parseRecoveryJson(text,1048576),base=name==='base';
 require(exact(v,base?['schemaVersion','profile','appReleaseId','businessId','snapshotToken','observedAt','vocabularyVersion','sourceCount','recordCount','scope','completePortableExport','completeBackup','postingIntegrityVerified','externalCoverageVerified','catalogRegistered','files']:['schemaVersion','profile','appReleaseId','businessId','snapshotToken','observedAt','ordinal','closingId','source','recordCount','storedRowBytes','storedRowSha256','exportedRowSha256','sourceIntegrityVerified','completePortableExport','completeBackup','files'])&&v.schemaVersion===1&&v.profile===(base?'crest.period-closing-base-source-candidate.v1':'crest.period-closing-source-part.v1')&&customerUuid(v.businessId)&&typeof v.appReleaseId==='string'&&/^[a-f0-9]{40}$/.test(v.appReleaseId)&&hash(v.snapshotToken)&&customerInstant(v.observedAt)&&v.completePortableExport===false&&v.completeBackup===false&&Array.isArray(v.files));
 if(base)require(v.vocabularyVersion===26&&v.sourceCount===221&&integer(v.recordCount,100000)&&typeof v.scope==='string'&&v.scope.length<=2000&&v.postingIntegrityVerified===false&&v.externalCoverageVerified===false&&v.catalogRegistered===false);
 else require(/^period-close-[0-9]{8}$/.test(name)&&integer(v.ordinal,100000)&&v.ordinal>=1&&name==='period-close-'+String(v.ordinal).padStart(8,'0')&&customerUuid(v.closingId)&&v.source==='crest.accounting_period_closes'&&v.recordCount===1&&integer(v.storedRowBytes,12582912)&&v.storedRowBytes>0&&hash(v.storedRowSha256)&&hash(v.exportedRowSha256)&&v.sourceIntegrityVerified===false);
 const expected=base?[...periodClosingBusinessSourceInventory.map(s=>s.source.replace('.','_')+'.csv'),...metadata]:['crest_accounting_period_closes.csv',...metadata],seen=new Set<string>();let bytes=Buffer.byteLength(text);
 const files=v.files.map(f=>{require(exact(f,['name','bytes','sha256'])&&typeof f.name==='string'&&expected.includes(f.name)&&!seen.has(f.name)&&integer(f.bytes,logicalIndex?134217728:67108864)&&f.bytes>0&&hash(f.sha256));seen.add(f.name);bytes+=f.bytes;return Object.freeze({name:f.name,bytes:f.bytes,sha256:f.sha256,sourceName:null as string|null,offset:0});});
 require(seen.size===expected.length&&(logicalIndex||bytes<=67108864));
 return Object.freeze({basePart:null as BasePart|null,businessId:v.businessId,appReleaseId:v.appReleaseId,snapshotToken:v.snapshotToken,observedAt:v.observedAt,recordCount:v.recordCount as number,closingId:base?null:v.closingId as string,files:Object.freeze(files)});
}

type BasePart=Readonly<{ordinal:number;partCount:number;manifest:string;index:ReturnType<typeof parseClosingBaseFileIndex>}>;
function parseBasePart(v:Record<string,unknown>,text:string,name:string):ClosingExportVolume{
 require(v.schemaVersion===1&&integer(v.ordinal,4096)&&v.ordinal>=1&&integer(v.partCount,4096)&&v.partCount>=v.ordinal&&name===(v.ordinal===1?'base':'base-'+String(v.ordinal).padStart(8,'0'))&&typeof v.baseManifest==='string'&&Array.isArray(v.files)&&v.files.length>0);
 const index=parseClosingBaseFileIndex(v.baseManifest),seen=new Set<string>();let bytes=Buffer.byteLength(text);
 const files=v.files.map(f=>{require(exact(f,['name','sourceName','offset','bytes','sha256'])&&typeof f.sourceName==='string'&&integer(f.offset,134217728)&&integer(f.bytes,16777216)&&f.bytes>0&&hash(f.sha256));const original=index.files.find(o=>o.name===f.sourceName);require(original&&f.offset+f.bytes<=original.bytes&&f.name===(f.offset===0&&f.bytes===original.bytes?original.name:original.name+'.part-'+String(f.offset).padStart(9,'0'))&&!seen.has(f.name));seen.add(f.name);bytes+=f.bytes;return Object.freeze({name:f.name,bytes:f.bytes,sha256:f.sha256,sourceName:f.sourceName,offset:f.offset});});
 require(bytes<=67108864);
 return Object.freeze({...index,basePart:Object.freeze({ordinal:v.ordinal,partCount:v.partCount,manifest:v.baseManifest,index}),files:Object.freeze(files)});
}
// Validate the complete logical file layout before admitting a completed spool.
// Counts apply to the whole base dataset, never to individual byte fragments.
export function verifyClosingBaseLayout(root:ReturnType<typeof parseClosingExportRoot>,volumes:readonly ReturnType<typeof parseClosingExportVolume>[]){
 require(volumes.length===root.volumes.length);const base=volumes[0]!;
 if(root.formatVersion<3){require(volumes.every(v=>v.basePart===null));return null;}
 require(base.basePart);const manifest=base.basePart.manifest,index=base.basePart.index,offsets=new Map(index.files.map(f=>[f.name,0]));let fileAt=0;
 for(let i=0;i<volumes.length;i++){
  const v=volumes[i]!;
  if(i>=root.baseVolumeCount){require(v.basePart===null&&v.closingId!==null);continue;}
  require(v.basePart&&v.basePart.ordinal===i+1&&v.basePart.partCount===root.baseVolumeCount&&v.basePart.manifest===manifest&&v.recordCount===root.baseRecordCount);
  for(const f of v.files){const original=index.files[fileAt];require(original&&f.sourceName===original.name&&f.offset===offsets.get(original.name));const end=f.offset+f.bytes;require(end<=original.bytes);offsets.set(original.name,end);if(end===original.bytes)fileAt++;}
 }
 require(fileAt===index.files.length);return index;
}
