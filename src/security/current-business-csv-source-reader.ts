import {ownerWorkspace167BusinessSourceInventory} from '../bookkeeping/owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from '../bookkeeping/owner-workspace167-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
import {verifyCustodyIntervalReviewCandidateSource} from '../bookkeeping/owner-custody-interval-review-source.ts';
import {verifyFeeSourceIntegrity} from '../bookkeeping/fee-source-integrity.ts';
import {verifyBusinessTransferSourceIntegrity} from '../bookkeeping/business-transfer-source-integrity.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {customerInstant,customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {currentBusinessInventoryForProfile} from './current-business-source-inventory.ts';
import {compareSourceKeys} from './current-business-source.ts';
import type {CurrentBusinessRows} from './current-business-source.ts';
import {readCurrentBusinessCsv,currentSourceCsvScalarFormat} from './current-business-source-csv.ts';
import {verifyPeriodCloseSourceIntegrity} from '../bookkeeping/period-close-source-integrity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CURRENT_BUSINESS_CSV_SOURCE_READ_REQUIRED');}
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function utf8(bytes:Uint8Array){const text=Buffer.from(bytes).toString('utf8');require(!text.includes('\0')&&Buffer.from(text).equals(Buffer.from(bytes)));return text;}
function metadata(source:string):unknown{
 require(Buffer.byteLength(source)<=33554432);const value:unknown=JSON.parse(source),pending=[{value,depth:0}];let fields=0,nodes=0;
 while(pending.length){const entry=pending.pop()!;require(++nodes<=8000000&&entry.depth<=8);if(entry.value&&typeof entry.value==='object'){if(!Array.isArray(entry.value))fields+=Object.keys(entry.value).length;for(const child of Object.values(entry.value))pending.push({value:child,depth:entry.depth+1});}}
 // Count decoded members independently of JSON.parse, which otherwise accepts
 // repeated keys. Strings consume escaped colons/quotes as one token.
 require((source.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===fields);return value;
}
type Expected=Pick<CurrentBusinessRows,'profile'|'businessId'|'snapshotToken'|'observedAt'>;
// The expected row profile/snapshot must come from the enclosing checked package.
// This reader provides no application/schema activation or restored write authority.
export function readCurrentBusinessCsvSource(manifestText:string,files:Readonly<Record<string,Uint8Array>>,expected:Expected):CurrentBusinessRows{
 const inventory=expected.profile==='crest.current-business-rows.v25'?ownerWorkspace167BusinessSourceInventory:expected.profile==='crest.current-business-rows.v21'?ownerCustodyIntervalReviewBusinessSourceInventory:currentBusinessInventoryForProfile(expected.profile);require(inventory&&customerUuid(expected.businessId)&&hash(expected.snapshotToken)&&customerInstant(expected.observedAt));
 const m=metadata(manifestText);require(exact(m,['schemaVersion','profile','businessId','snapshotToken','observedAt','recordCount','scope','scalarFormat','completePortableExport','completeBackup','files'])&&m.schemaVersion===1&&m.profile==='crest.current-business-csv.v1'&&m.businessId===expected.businessId&&m.snapshotToken===expected.snapshotToken&&m.observedAt===expected.observedAt&&Number.isSafeInteger(m.recordCount)&&Number(m.recordCount)>=0&&Number(m.recordCount)<=100000&&typeof m.scope==='string'&&m.scalarFormat===currentSourceCsvScalarFormat&&m.completePortableExport===false&&m.completeBackup===false&&Array.isArray(m.files)&&m.files.length===inventory.length+2&&Object.keys(files).length===m.files.length);
 const names=new Set<string>();let bytes=Buffer.byteLength(manifestText);
 for(const file of m.files){require(exact(file,['name','bytes','sha256'])&&typeof file.name==='string'&&/^[a-z][a-z0-9_]{0,79}\.(csv|json)$/.test(file.name)&&!names.has(file.name)&&Number.isSafeInteger(file.bytes)&&Number(file.bytes)>0&&Number(file.bytes)<=33554432&&hash(file.sha256));names.add(file.name);const data=files[file.name];require(Object.hasOwn(files,file.name)&&data instanceof Uint8Array&&data.byteLength===file.bytes&&createHash('sha256').update(data).digest('hex')===file.sha256);bytes+=data.byteLength;require(bytes<=67108864);}
 require(Object.keys(files).every(name=>names.has(name))&&files['current_business_dictionary.json'] instanceof Uint8Array&&files['current_business_escape_map.json'] instanceof Uint8Array);
 const dictionary=metadata(utf8(files['current_business_dictionary.json']!)),escapes=metadata(utf8(files['current_business_escape_map.json']!));
 const csvNames=inventory.map(source=>source.source.replace('.','_')+'.csv');require(exact(dictionary,csvNames)&&exact(escapes,csvNames));let recordCount=0;
 const sources=inventory.map((descriptor,i)=>{
  const name=csvNames[i]!;require(names.has(name));const d=dictionary[name],flags=escapes[name];
  require(exact(d,['source','columns','types','primaryKey','records'])&&d.source===descriptor.source&&Array.isArray(d.columns)&&d.columns.length===descriptor.columns.length&&d.columns.every((column,index)=>column===descriptor.columns[index])&&exact(d.types,descriptor.columns)&&descriptor.columns.every(column=>typeof (d.types as Record<string,unknown>)[column]==='string')&&Array.isArray(d.primaryKey)&&d.primaryKey.length>=1&&d.primaryKey.length<=16&&new Set(d.primaryKey).size===d.primaryKey.length&&d.primaryKey.every(key=>typeof key==='string'&&descriptor.columns.includes(key))&&Number.isSafeInteger(d.records)&&Number(d.records)>=0&&Number(d.records)<=100000&&Array.isArray(flags));
  const safeFlags=flags.map(flag=>{require(exact(flag,['row','column'])&&Number.isSafeInteger(flag.row)&&Number(flag.row)>=1&&typeof flag.column==='string'&&descriptor.columns.includes(flag.column));return {row:flag.row as number,column:flag.column};});
  const primaryKey=d.primaryKey as string[],rows=readCurrentBusinessCsv(utf8(files[name]!),descriptor.columns,safeFlags);require(rows.length===d.records);recordCount+=rows.length;require(recordCount<=100000);
  let previous:string[]|null=null;for(const row of rows){require(descriptor.source==='crest.businesses'?row.id===expected.businessId:row.business_id===expected.businessId);const key=primaryKey.map(column=>row[column]);require(key.every(v=>typeof v==='string'));const current=key as string[];require(previous===null||compareSourceKeys(previous,current)<0);previous=current;}
  return Object.freeze({source:descriptor.source,columns:descriptor.columns,types:Object.freeze({...d.types}) as Readonly<Record<string,string>>,primaryKey:Object.freeze([...primaryKey]),rows:Object.freeze(rows.map(row=>Object.freeze(row)))});
 });
 require(names.has('current_business_dictionary.json')&&names.has('current_business_escape_map.json')&&recordCount===m.recordCount);
 const capture:CurrentBusinessRows=Object.freeze({schemaVersion:1,profile:expected.profile,businessId:expected.businessId,snapshotToken:expected.snapshotToken,observedAt:expected.observedAt,sources:Object.freeze(sources),recordCount,completePortableExport:false,completeBackup:false});
 if(capture.profile==='crest.current-business-rows.v25')verifyOwnerWorkspace167Source(capture);if(capture.profile==='crest.current-business-rows.v21')verifyCustodyIntervalReviewCandidateSource(capture);if(capture.profile==='crest.current-business-rows.v10')verifyFeeSourceIntegrity(capture);if(capture.profile==='crest.current-business-rows.v7')verifyPeriodCloseSourceIntegrity(capture);if((capture.profile==='crest.current-business-rows.v8'||capture.profile==='crest.current-business-rows.v9'))verifyBusinessTransferSourceIntegrity(capture);return capture;
}
