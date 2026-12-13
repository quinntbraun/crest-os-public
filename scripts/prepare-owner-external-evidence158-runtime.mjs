import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),file='20270517185000_owner_actual_capital_return.sql',bytes=await readFile('supabase/migrations/'+file),registry=JSON.parse(await readFile('supabase/migration-checksums.json'));
assert.equal(hash(bytes),'78849e9f489e0b021150cab8b3f76bcadcdf75bb54d7a01c53de9b66ce142f6f');assert.equal(registry.migrations.find(row=>row.file===file)?.sha256,hash(bytes));
const match=/CREATE FUNCTION crest_commands[.]record_posted_finance_export_access_v157\([\s\S]*?END \$handoff\$;/.exec(bytes.toString());assert(match);
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid',finance=[
 'crest_commands.save_fictional_owner_external_evidence('+auth+',uuid,jsonb)',
 'crest_commands.lookup_fictional_owner_external_evidence('+auth+',uuid,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_external_evidence('+auth+',uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.read_fictional_owner_external_evidence_directory('+auth+',uuid,text,uuid)',
 'crest_commands.read_fictional_owner_external_evidence_history('+auth+',uuid,bigint)',
],audit='crest_commands.record_posted_finance_export_access_v158('+auth+',uuid,integer,text,text,text,text,integer)',page='crest_commands.business_source_page_v16(uuid,text,text,text[],integer)';
const definition=match[0].replaceAll('record_posted_finance_export_access_v157','record_posted_finance_export_access_v158').replaceAll('source_version<>157','source_version<>158').replaceAll('crest.posted-finance-source.v29','crest.posted-finance-source.v30');
const grants=[...finance.map(signature=>({signature,role:'crest_finance_preview'})),{signature:page,role:'crest_export'},{signature:audit,role:'crest_web'}];
let sql='-- Exact held158 service permissions and distinct v30 export audit. No installation or activation.\nGRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;\nSET LOCAL ROLE crest_command_owner;\n'+definition+'\nRESET ROLE;\nREVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;\nREVOKE ALL ON FUNCTION '+audit+' FROM PUBLIC;\n';
for(const grant of grants)sql+='GRANT EXECUTE ON FUNCTION '+grant.signature+' TO '+grant.role+';\n';
await writeFile('planning/proposals/owner_external_evidence158_runtime.sql',sql);
await writeFile('planning/OWNER_EXTERNAL_EVIDENCE158_RUNTIME_ROUTINES.json',JSON.stringify({registered:false,productionActivation:false,normalApplicationAdmitted:false,requiresExact158ApplicationBuild:true,sha256:hash(sql),functions:[...finance.map(signature=>({signature,owner:'crest_finance_account_owner'})),{signature:page,owner:'crest_business_source_owner'},{signature:audit,owner:'crest_command_owner'}],grants},null,2)+'\n');
console.log(JSON.stringify({sha256:hash(sql),financeCommands:finance.length}));
