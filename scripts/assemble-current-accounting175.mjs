import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassified174} from './assemble-unclassified174.mjs';
import {assembleReportDownloadAccess} from './assemble-report-download-access.mjs';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {unclassifiedOutflowSignatures} from '../src/bookkeeping/unclassified-outflow-capability.ts';
import {currentAccounting175Identity} from '../src/tooling/current-accounting175-identity.ts';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function assembleCurrentAccounting175(){
 const predecessor=await assembleUnclassified174();assert.equal(predecessor.candidateRevision,4);assert.equal(predecessor.sha256,'a0cc4f459d56a2a376cf4435cdbaf3a4d180f0d10a0ac4bdd22075618a1e8e40');
 const frozen=JSON.parse(await readFile(new URL('../tests/support/registered173-migration-checksums.json',import.meta.url)));
 const history=[...frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),{version:predecessor.migrationVersion,name:predecessor.migrationName}];assert.equal(history.length,174);
 // This digest is separately observed with pg_catalog search_path. The
 // previously recorded default-path digest and all174 bytes stay unchanged.
 const guard=`RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $accounting174_predecessor$
DECLARE actual_count integer;actual_sha256 text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $expected_history$${JSON.stringify(history)}$expected_history$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CURRENT_ACCOUNTING174_PREDECESSOR_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO actual_count,actual_sha256 FROM (${unclassified173RoutineIdentitySql}) observed;
 IF actual_count<>2085 OR actual_sha256<>'4100b59d11e5a8784ae9c8f2117b1398b1fc5e1e3b84d21db321d8805aec8592' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CURRENT_ACCOUNTING174_PREDECESSOR_REQUIRED';END IF;
END $accounting174_predecessor$;
`;
 const original=await readFile(new URL('../planning/proposals/current_closing_private_exports173.sql',import.meta.url),'utf8');
 const registry173=frozen.migrations.at(-1);assert.equal(sha(original),registry173.sha256);
 const start=original.indexOf('SET LOCAL ROLE crest_schema_owner;'),end=original.indexOf('SET LOCAL ROLE crest_business_source_owner;',start);assert(start>0&&end>start);
 let protocol='RESET ROLE;\n'+original.slice(start,end);
 const requestStart=protocol.indexOf('CREATE FUNCTION crest_commands.request_current_source_export_v17_for_execution('),requestEnd=protocol.indexOf('RESET ROLE;',requestStart);assert(requestStart>0&&requestEnd>requestStart);
 const request=protocol.slice(requestStart,requestEnd).replaceAll('request_current_source_export_v17_for_execution','request_current_source_export_v18_for_execution').replace(/\b173\b/g,'175');
 protocol=protocol.slice(0,requestStart)+request+protocol.slice(requestEnd);
 assert((protocol.match(/149,170,173\)/g)??[]).length>=3);assert((protocol.match(/'173'::jsonb\)/g)??[]).length>=1);
 protocol=protocol.replaceAll('149,170,173)','149,170,173,175)').replaceAll("'173'::jsonb)","'173'::jsonb,'175'::jsonb)").replaceAll('request_current_source_export_v17_for_execution','request_current_source_export_v18_for_execution');
 const metadata=await readFile(new URL('../planning/proposals/unclassified_runtime_metadata174.sql',import.meta.url),'utf8');assert.equal(sha(metadata),'ebe19711450f6a62373f8fb7e95371442b9dc37c2a227aaa900a8038819abcc5');
 const nextMetadata=metadata.replace('CREATE FUNCTION crest_commands.read_unclassified_outflow_runtime_history','CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_outflow_runtime_history').replace('LIMIT 175','LIMIT 176');assert.notEqual(nextMetadata,metadata);
 assert.equal(unclassifiedOutflowSignatures.length,18);assert.equal(new Set(unclassifiedOutflowSignatures).size,18);
 const grantSql='RESET ROLE;\nSET LOCAL ROLE crest_finance_account_owner;\n'+unclassifiedOutflowSignatures.slice(1).map(signature=>'GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview;').join('\n')+'\nRESET ROLE;\nSET LOCAL ROLE crest_business_source_owner;\nGRANT EXECUTE ON FUNCTION crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer) TO crest_export;\nRESET ROLE;\n';
 const native=await readFile(new URL('../planning/proposals/native_export_core173.sql',import.meta.url),'utf8');assert.equal(sha(native),'4ec8eb621b7db29739233adf61abdce6ca0f710083386d3900fcdce77bf90331');
 const permitStart=native.indexOf('CREATE FUNCTION crest_private.native_export_storage_permit('),permitEnd=native.indexOf('RESET ROLE;',permitStart);assert(permitStart>0&&permitEnd>permitStart);
 const permit=native.slice(permitStart,permitEnd).replace('CREATE FUNCTION crest_private.native_export_storage_permit','CREATE OR REPLACE FUNCTION crest_private.native_export_storage_permit').replace('j.source_schema_version=173','j.source_schema_version IN(173,175)');assert.notEqual(permit,native.slice(permitStart,permitEnd));
 const report=await assembleReportDownloadAccess(),needle=JSON.stringify(history.map(row=>[row.version,row.name]));assert.equal(report.split(needle).length,2);
 const boundedReport=report.replace('ORDER BY version LIMIT 175) bounded_history','ORDER BY version LIMIT 176) bounded_history');assert.notEqual(boundedReport,report);
 const known=boundedReport.replace(needle,needle+','+JSON.stringify([...history.map(row=>[row.version,row.name]),[currentAccounting175Identity.version,currentAccounting175Identity.name]]));
 const sql='-- Held175 normal accounting/export/report adoption. No production activation.\n'+guard+protocol+'\n'+nextMetadata+'\n'+grantSql+'\nSET LOCAL ROLE crest_schema_owner;\nGRANT CREATE ON SCHEMA crest_private TO crest_native_export_owner;\nRESET ROLE;\nSET LOCAL ROLE crest_native_export_owner;\n'+permit+'\nRESET ROLE;\nSET LOCAL ROLE crest_schema_owner;\nREVOKE CREATE ON SCHEMA crest_private FROM crest_native_export_owner;\nRESET ROLE;\n'+known+'\nRESET ROLE;\n';
 return Object.freeze({sourceSchemaVersion:174,targetSchemaVersion:175,migrationVersion:currentAccounting175Identity.version,migrationName:currentAccounting175Identity.name,sql,sha256:sha(sql),predecessorSha256:predecessor.sha256,predecessorGuardSql:guard,protocolSha256:sha(protocol),metadataSha256:sha(nextMetadata),nativePermitSha256:sha(permit),reportSha256:sha(known),normalRuntimeRegistered:false,productionActivation:false,completeBackup:false});
}
