import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const bytes=await readFile('supabase/migrations/20270518185000_owner_external_evidence.sql');
if(createHash('sha256').update(bytes).digest('hex')!=='007614decb0eac0588cac2fe8a7fa2a5fc6f7c5ee6000cdd2d2451f58f90b4c5')throw Error('MATCH_RUNTIME_BASELINE_REQUIRED');
const match=/CREATE FUNCTION crest_commands[.]record_posted_finance_export_access_v158\([\s\S]*?END \$handoff\$;/.exec(bytes.toString());if(!match)throw Error('MATCH_EXPORT_AUDIT_REQUIRED');
const authority='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid',finance=[
 'save_fictional_owner_external_match('+authority+',uuid,jsonb)',
 'release_fictional_owner_external_match('+authority+',uuid,jsonb)',
 'lookup_fictional_owner_external_match('+authority+',uuid,uuid,uuid,uuid,text)',
 'retire_fictional_owner_external_match('+authority+',uuid,uuid,uuid,uuid,text,text)',
 'read_fictional_owner_external_match_workspace('+authority+',uuid,date,date)',
 'read_fictional_owner_external_match_history('+authority+',uuid,bigint)',
].map(name=>'crest_commands.'+name),audit='crest_commands.record_posted_finance_export_access_v159('+authority+',uuid,integer,text,text,text,text,integer)',page='crest_commands.business_source_page_v17(uuid,text,text,text[],integer)';
const definition=match[0].replaceAll('record_posted_finance_export_access_v158','record_posted_finance_export_access_v159').replaceAll('source_version<>158','source_version<>159').replaceAll('crest.posted-finance-source.v30','crest.posted-finance-source.v31');
const grants=[...finance.map(signature=>({signature,role:'crest_finance_preview'})),{signature:page,role:'crest_export'},{signature:audit,role:'crest_web'}];
let sql='-- Proposed159 permissions. No owner installation or HTTP feature activation.\nGRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;\nSET LOCAL ROLE crest_command_owner;\n'+definition+'\nRESET ROLE;\nREVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;\nREVOKE ALL ON FUNCTION '+audit+' FROM PUBLIC;\n';
for(const grant of grants)sql+='GRANT EXECUTE ON FUNCTION '+grant.signature+' TO '+grant.role+';\n';
await writeFile('planning/proposals/owner_external_match159_runtime.sql',sql);
await writeFile('planning/OWNER_EXTERNAL_MATCH159_RUNTIME_ROUTINES.json',JSON.stringify({registered:false,productionActivation:false,normalApplicationAdmitted:false,requiresExact159ApplicationBuild:true,sha256:createHash('sha256').update(sql).digest('hex'),functions:[...finance.map(signature=>({signature,owner:'crest_finance_account_owner'})),{signature:page,owner:'crest_business_source_owner'},{signature:audit,owner:'crest_command_owner'}],grants},null,2)+'\n');
