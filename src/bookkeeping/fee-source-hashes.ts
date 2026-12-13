import {unclassifiedBusinessSourceInventory} from './unclassified-source-columns.ts';
import {unclassifiedSourceRow} from './unclassified-source-context.ts';
import {verifyUnclassifiedEmbeddedFeeHash} from './unclassified-embedded-fee-hash.ts';
import {postgresJsonb as feeSourceJsonb} from './postgres-jsonb.ts';
export {postgresJsonb as feeSourceJsonb} from './postgres-jsonb.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
import {ownerMixedFeeFinancialSourceInventory} from './owner-mixed-fee-source-columns.ts';
import {ownerOpeningBusinessSourceInventory} from './owner-opening-source-columns.ts';
import {ownerFundingBusinessSourceInventory} from './owner-funding-source-columns.ts';
import {ownerCustodyBusinessSourceInventory} from './owner-custody-source-columns.ts';
// Offline held150 source fingerprints only. This is not the full posting proof.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid} from '../customer/customer-contract.ts';
import {currentBusinessSourceInventoryFees} from '../security/current-business-source-inventory.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseEconomicFeeIdentity,economicFeeIdentityKey} from './economic-fee-identity.ts';
type Source=CurrentBusinessRows['sources'][number];
type Row=Source['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('FEE_SOURCE_HASH_REQUIRED');}
// PostgreSQL JSONB text sorts keys by UTF-8 byte length, then byte order. Bigint
// tokens remain integers throughout; never round cents through a JS number.

export function sourceTimestamp(value:string){
 require(customerInstant(value));
 const match=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\.(\d{6})Z$/.exec(value);require(match);
 const fraction=match[2]!.replace(/0+$/,'');
 return match[1]+(fraction?'.'+fraction:'')+'+00:00';
}
export function feeSourceSqlRow(source:Pick<Source,'columns'|'types'>,row:Row){
 require(isDeepStrictEqual(Object.keys(row).sort(),[...source.columns].sort())&&isDeepStrictEqual(Object.keys(source.types).sort(),[...source.columns].sort()));
 const result:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
 for(const column of source.columns){
  const value=row[column],type=source.types[column];require(value===null||typeof value==='string');
  // Closed row vocabulary used by the fee hashes, not a generic SQL converter.
  require(type==='uuid'||type==='text'||type==='date'||type==='timestamp with time zone'||type==='boolean'||type==='smallint'||type==='integer'||type==='bigint');
  if(value===null){result[column]=null;continue;}
  if(type==='uuid'){require(customerUuid(value));result[column]=value;}
  else if(type==='date'){require(customerDate(value));result[column]=value;}
  else if(type==='timestamp with time zone')result[column]=sourceTimestamp(value);
  else if(type==='boolean'){require(value==='true'||value==='false');result[column]=value==='true';}
  else if(type==='smallint'||type==='integer'||type==='bigint'){
   require(/^(0|-?[1-9][0-9]*)$/.test(value));const integer=BigInt(value),limit=type==='smallint'?32768n:type==='integer'?2147483648n:9223372036854775808n;
   require(integer>=-limit&&integer<limit);result[column]=integer;
  }else{require(!value.includes('\0')&&Buffer.from(value).toString('utf8')===value);result[column]=value;}
 }
 return result;
}
const sha=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value),'utf8').digest('hex');
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function positive(row:Row){const value=text(row,'cents');require(/^[1-9][0-9]{0,18}$/.test(value)&&BigInt(value)<=9223372036854775807n);return BigInt(value);}
export function verifyFeeSourceHashes(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,candidate?:'ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerActualReturn'|'ownerMixedFee'|'unclassified173'){
 require(candidate===undefined||['ownerCustody','ownerFunding','ownerOpening','ownerActualReturn','ownerMixedFee','unclassified173'].includes(candidate));
 const inventory=candidate==='unclassified173'?unclassifiedBusinessSourceInventory:candidate==='ownerMixedFee'?ownerMixedFeeFinancialSourceInventory:candidate==='ownerActualReturn'?ownerActualReturnBusinessSourceInventory:candidate==='ownerOpening'?ownerOpeningBusinessSourceInventory:candidate==='ownerFunding'?ownerFundingBusinessSourceInventory:candidate==='ownerCustody'?ownerCustodyBusinessSourceInventory:currentBusinessSourceInventoryFees;
 require(customerUuid(capture.businessId)&&capture.sources.length===inventory.length);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===capture.sources.length);
 for(const descriptor of inventory){
  const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));
  for(const row of source.rows)require((source.source==='crest.businesses'?row.id:row.business_id)===capture.businessId&&isDeepStrictEqual(Object.keys(row).sort(),[...descriptor.columns].sort()));
 }
 function source(name:string){const value=sources.get(name);require(value);return value;}
 function index(name:string){const values=new Map<string,Row>();for(const row of source(name).rows){const id=text(row,'id');require(customerUuid(id)&&!values.has(id));values.set(id,row);}return values;}
 const events=index('crest.financial_events'),entries=index('crest.journal_entries'),lines=index('crest.journal_lines'),mappings=index('crest.account_mapping_versions'),fees=index('crest.money_account_fees'),channels=index('crest.money_channel_versions'),evidence=index('crest.external_money_evidence');
 function get(values:Map<string,Row>,id:string|null|undefined){require(typeof id==='string');const value=values.get(id);require(value);return value;}
 const typed=(name:string,row:Row)=>{const value=feeSourceSqlRow(source(name),row),keys=(candidate==='ownerOpening'||candidate==='ownerActualReturn'||candidate==='ownerMixedFee'||candidate==='unclassified173')?(name==='crest.financial_events'?['owner_settlement_id','owner_funding_correction_id','owner_capital_return_reversal_id',...(candidate==='ownerActualReturn'||candidate==='ownerMixedFee'||candidate==='unclassified173'?['owner_actual_capital_return_id']:[])]:name==='crest.journal_lines'?['custody_movement_id','owner_opening_obligation_id']:[]):candidate!==undefined?(name==='crest.financial_events'?candidate==='ownerFunding'?['owner_settlement_id','owner_funding_correction_id']:['owner_settlement_id']:name==='crest.journal_lines'?['custody_movement_id']:[]):[];for(const key of keys){require(value[key]===null);delete value[key];}return value;};
 const identities=new Set<string>(),ids=new Set<string>(),operations=new Set<string>(),assigned=new Set<string>(),capacity=new Map<string,bigint>();let embedded=0,standalone=0;
 for(const c of source('crest.fee_components').rows){
  const id=text(c,'id'),operation=text(c,'operation_id');require(customerUuid(id)&&customerUuid(operation)&&!ids.has(id)&&!operations.has(operation));ids.add(id);operations.add(operation);
  const economic=parseEconomicFeeIdentity({businessId:c.business_id,providerNamespace:c.provider_namespace,externalAccountId:c.economic_account_id,namespace:c.id_namespace,id:c.external_id,normalizationRule:c.normalization_rule},capture.businessId),key=economicFeeIdentityKey(economic,capture.businessId);require(!identities.has(key));identities.add(key);
  const event=get(events,c.event_id),line=get(lines,c.journal_line_id),entry=get(entries,line.entry_id),mapping=get(mappings,line.fixed_mapping_id),amount=positive(c);
  require(entry.event_id===event.id&&mapping.account_id===line.account_id&&mapping.purpose==='fee'&&line.credit_cents==='0'&&/^[1-9][0-9]*$/.test(text(line,'debit_cents')));
  const total=(capacity.get(text(line,'id'))??0n)+amount;require(total<=BigInt(text(line,'debit_cents')));capacity.set(text(line,'id'),total);
  let digest:string;
  if(c.mode==='embedded'){
   require(event.template!=='P20');embedded++;
   digest=sha([typed('crest.financial_events',event),typed('crest.journal_entries',entry),typed('crest.journal_lines',line),typed('crest.account_mapping_versions',mapping)]);
  }else{
   require(c.mode==='standalone'&&event.template==='P20');standalone++;
   const fee=get(fees,event.money_account_fee_id),channel=get(channels,fee.channel_version_id),external=get(evidence,fee.debit_evidence_id);
   require(fee.fee_component_id===id&&fee.cents===c.cents&&fee.operation_id===operation&&fee.created_by===c.created_by&&fee.fee_mapping_id===mapping.id&&line.money_account_fee_id===fee.id&&line.debit_cents===c.cents&&!assigned.has(text(fee,'id')));assigned.add(text(fee,'id'));
   require(channel.account_id===c.economic_account_id&&channel.provider_namespace===c.provider_namespace&&external.external_account_id===channel.account_id&&external.provider_namespace===channel.provider_namespace&&external.signed_cents===(-amount).toString()&&external.zero_net_receipt_payment_id===null);
   digest=sha(['crest.money-account-fee-source.v1',typed('crest.money_account_fees',fee),typed('crest.money_channel_versions',channel),typed('crest.account_mapping_versions',mapping),typed('crest.external_money_evidence',external),economic,{reference:c.evidence_reference,sha256:c.evidence_sha256},c.reason]);
  }
  const retained=c.mode==='embedded'?[['crest.financial_events',event],['crest.journal_entries',entry],['crest.journal_lines',line],['crest.account_mapping_versions',mapping]].map(([name,row])=>unclassifiedSourceRow(capture,name as string,row as Row)):[];
  if(retained.some(Boolean)){require(retained.every(Boolean));verifyUnclassifiedEmbeddedFeeHash(retained as {source:Source;row:Row}[],text(c,'source_sha256'));}
  else if(candidate==='unclassified173'&&c.mode==='embedded')verifyUnclassifiedEmbeddedFeeHash([{source:source('crest.financial_events'),row:event},{source:source('crest.journal_entries'),row:entry},{source:source('crest.journal_lines'),row:line},{source:source('crest.account_mapping_versions'),row:mapping}],text(c,'source_sha256'));
  else require(digest===c.source_sha256);
 }
 require(assigned.size===fees.size);
 return Object.freeze({embeddedHashes:embedded,standaloneHashes:standalone,fullPostingProof:false as const});
}
