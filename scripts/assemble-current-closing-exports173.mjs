import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {currentPeriodClosing172SourceProfile as base} from '../src/tooling/current-period-closing172-identity.ts';
import {currentBusinessExport170SourceProfile} from '../src/tooling/current-business-export170-identity.ts';
import {unclassified173PredecessorGuard} from './unclassified173-predecessor.mjs';

const root=new URL('../',import.meta.url),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function assembleCurrentClosingExports173({writeNewProposal=false}={}){
 assert.equal(typeof writeNewProposal,'boolean');
 const frozen=await readFile(new URL('tests/support/registered172-migration-checksums.json',root));assert.equal(sha(frozen),base.migrationRegistrySha256);
 const registry=JSON.parse(frozen);assert.equal(registry.migrations.length,172);
 for(const entry of registry.migrations)assert.equal(sha(await readFile(new URL('supabase/migrations/'+entry.file,root))),entry.sha256);
 const original=await readFile(new URL('supabase/migrations/20270528185300_current_business_source_exports.sql',root));assert.equal(sha(original),currentBusinessExport170SourceProfile.migrationSha256);
 const identity=JSON.parse(await readFile(new URL('planning/CURRENT172_ROUTINE_SQL_IDENTITY.json',root)));assert.equal(identity.migrationRegistrySha256,base.migrationRegistrySha256);assert.equal(identity.routineSqlSha256,'57dc21a902f7d90487ee378d6c1485c7322238fa662359647adfc8e61008c5bf');
 const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 // Reuse the already tested complete owner/routine/ACL observation, changing
 // only its diagnostic name. No held accounting command is included here.
 const guard=unclassified173PredecessorGuard({history,routineSha256:identity.routineSqlSha256}).replaceAll('UNCLASSIFIED_CURRENT172_PREDECESSOR_REQUIRED','CURRENT_EXPORT172_PREDECESSOR_REQUIRED');
 const source=original.toString('utf8'),offset=source.indexOf('SET LOCAL ROLE crest_schema_owner;');assert(offset>0);
 let protocol='RESET ROLE;\n'+source.slice(offset);
 const requestStart=protocol.indexOf('CREATE FUNCTION crest_commands.request_current_source_export_v16_for_execution('),requestEnd=protocol.indexOf('RESET ROLE;',requestStart);assert(requestStart>0&&requestEnd>requestStart);
 const oldRequest=protocol.slice(requestStart,requestEnd),request=oldRequest.replaceAll('request_current_source_export_v16_for_execution','request_current_source_export_v17_for_execution').replace(/\b170\b/g,'173');
 assert.notEqual(request,oldRequest);protocol=protocol.slice(0,requestStart)+request+protocol.slice(requestEnd);
 const numericLists=(protocol.match(/149,170\)/g)??[]).length,jsonLists=(protocol.match(/'170'::jsonb\)/g)??[]).length;assert(numericLists>=3&&jsonLists>=1);
 protocol=protocol.replaceAll('149,170)','149,170,173)').replaceAll("'170'::jsonb)","'170'::jsonb,'173'::jsonb)").replaceAll('request_current_source_export_v16_for_execution','request_current_source_export_v17_for_execution');
 const core=await readFile(new URL('planning/proposals/native_export_core173.sql',root),'utf8');assert.equal(sha(core),'4ec8eb621b7db29739233adf61abdce6ca0f710083386d3900fcdce77bf90331');
 const sql='-- Forward proposal173: current closing exports; no production activation.\n-- Pinned CLI template:20261204074732_current_closing_private_exports.sql.\n'+guard+protocol+'\nSET LOCAL ROLE crest_business_source_owner;\nGRANT EXECUTE ON FUNCTION crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer) TO crest_export;\nRESET ROLE;\n'+core;
 const proposal='planning/proposals/current_closing_private_exports173.sql';
 if(writeNewProposal)await writeFile(new URL(proposal,root),sql,{flag:'wx'});else assert.equal(await readFile(new URL(proposal,root),'utf8'),sql);
 return Object.freeze({sourceSchemaVersion:173,predecessorSchemaVersion:172,predecessorRegistrySha256:base.migrationRegistrySha256,migrationVersion:'20270528185600',migrationName:'current_closing_private_exports',proposal,sha256:sha(sql),nativeCoreSha256:sha(core),originalExportProtocolSha256:sha(original),numericLists,jsonLists,registered:false,productionActivation:false});
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await assembleCurrentClosingExports173({writeNewProposal:process.argv.includes('--write-new-proposal')})));
