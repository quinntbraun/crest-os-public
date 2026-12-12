import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleCurrentAccounting175} from './assemble-current-accounting175.mjs';
import {currentAccounting175Identity} from '../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../src/tooling/unclassified174-identity.ts';
import {resolutionReference176Identity} from '../src/tooling/resolution-reference176-identity.ts';

// Candidate revision2 adds normal export protocol recognition to the held176
// migration. The separately qualified revision1 is retained byte-for-byte.
// Registered173 and both predecessor candidate migrations remain unchanged.
export async function assembleResolutionReference176Adoption(){
 const prior=await assembleCurrentAccounting175(),sql=prior.sql;
 const start=sql.indexOf('SET LOCAL ROLE crest_schema_owner;',sql.indexOf('END $accounting174_predecessor$;'));
 const end=sql.indexOf('-- Unregistered174 runtime metadata extension;',start);
 assert(start>0&&end>start);
 let protocol=sql.slice(start,end);
 const requestStart=protocol.indexOf('CREATE FUNCTION crest_commands.request_current_source_export_v18_for_execution('),requestEnd=protocol.indexOf('RESET ROLE;',requestStart);
 assert(requestStart>0&&requestEnd>requestStart);
 const request=protocol.slice(requestStart,requestEnd).replaceAll('request_current_source_export_v18_for_execution','request_current_source_export_v19_for_execution').replace(/\b175\b/g,'176');
 protocol=protocol.slice(0,requestStart)+request+protocol.slice(requestEnd);
 assert((protocol.match(/149,170,173,175\)/g)??[]).length>=3);
 assert((protocol.match(/'173'::jsonb,'175'::jsonb\)/g)??[]).length>=1);
 protocol=protocol.replaceAll('149,170,173,175)','149,170,173,175,176)').replaceAll("'173'::jsonb,'175'::jsonb)","'173'::jsonb,'175'::jsonb,'176'::jsonb)").replaceAll('request_current_source_export_v18_for_execution','request_current_source_export_v19_for_execution');
 const permitStart=sql.indexOf('CREATE OR REPLACE FUNCTION crest_private.native_export_storage_permit('),permitEnd=sql.indexOf('RESET ROLE;',permitStart);assert(permitStart>0&&permitEnd>permitStart);
 const permit=sql.slice(permitStart,permitEnd).replace('j.source_schema_version IN(173,175)','j.source_schema_version IN(173,175,176)');assert.notEqual(permit,sql.slice(permitStart,permitEnd));
 const reportStart=sql.indexOf('-- Unregistered report handoff.');assert(reportStart>0);
 let report=sql.slice(reportStart).replace('CREATE FUNCTION crest_commands.record_financial_report_download_access','CREATE OR REPLACE FUNCTION crest_commands.record_financial_report_download_access');const frozen=JSON.parse(await readFile(new URL('../tests/support/registered173-migration-checksums.json',import.meta.url))),history=[...frozen.migrations.map(row=>[row.version,row.file.slice(15,-4)]),[unclassified174Identity.version,unclassified174Identity.name],[currentAccounting175Identity.version,currentAccounting175Identity.name]];
 const needle=JSON.stringify(history);assert.equal(report.split(needle).length,2);
 report=report.replace(needle,needle+','+JSON.stringify([...history,[resolutionReference176Identity.version,resolutionReference176Identity.name]]));
 assert.equal(report.split('ORDER BY version LIMIT 176) bounded_history').length,2);report=report.replace('ORDER BY version LIMIT 176) bounded_history','ORDER BY version LIMIT 177) bounded_history');
 const result='\n-- Held176 revision2: preserve existing export admission and storage protections.\nRESET ROLE;\n'+protocol+'\nRESET ROLE;\nSET LOCAL ROLE crest_schema_owner;\nGRANT CREATE ON SCHEMA crest_private TO crest_native_export_owner;\nRESET ROLE;\nSET LOCAL ROLE crest_native_export_owner;\n'+permit+'\nRESET ROLE;\nSET LOCAL ROLE crest_schema_owner;\nREVOKE CREATE ON SCHEMA crest_private FROM crest_native_export_owner;\nRESET ROLE;\n'+report;
 return Object.freeze({sql:result,sha256:createHash('sha256').update(result).digest('hex'),predecessorSha256:prior.sha256,registered:false,productionActivation:false});
}
