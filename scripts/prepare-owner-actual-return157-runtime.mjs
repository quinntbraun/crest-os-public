import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex'),file='20270516185000_owner_money_report_coverage.sql',registry=JSON.parse(await readFile('supabase/migration-checksums.json','utf8')),bytes=await readFile('supabase/migrations/'+file);
if(registry.migrations.find(row=>row.file===file)?.sha256!==hash(bytes))throw Error('Exact registered156 audit predecessor required');
const sql156=bytes.toString(),start=sql156.indexOf('GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;');if(start<0)throw Error('Exact export audit boundary required');
let audit=sql156.slice(start);for(const [a,b]of [['record_posted_finance_export_access_v156','record_posted_finance_export_access_v157'],['source_version<>156','source_version<>157'],['crest.posted-finance-source.v28','crest.posted-finance-source.v29']]){if(!audit.includes(a))throw Error('Exact audit anchor required');audit=audit.replaceAll(a,b);}
const reports=JSON.parse(await readFile('planning/OWNER_ACTUAL_RETURN157_REPORT_ROUTINES.json','utf8')),workspace=JSON.parse(await readFile('planning/OWNER_ACTUAL_RETURN157_WORKSPACE_ROUTINES.json','utf8'));
for(const [path,plan]of [['planning/proposals/owner_actual_return157_reports.sql',reports],['planning/proposals/owner_actual_return157_workspace.sql',workspace]])if(hash(await readFile(path))!==plan.sha256)throw Error('Exact reviewed command family required');
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid',finance=[
 'crest_commands.record_fictional_owner_actual_capital_return('+auth+',uuid,jsonb)',
 'crest_commands.lookup_fictional_owner_actual_capital_return('+auth+',uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_actual_capital_return('+auth+',uuid,uuid,uuid,uuid,text)',
 ...[...reports.functions,...workspace.functions].filter(row=>row.signature.startsWith('crest_commands.')).map(row=>{if(row.owner!=='crest_finance_account_owner')throw Error('Reviewed finance command owner required');return row.signature;}),
];
if(finance.length!==17||new Set(finance).size!==17)throw Error('Exact17 reviewed finance commands required');
const auditSignature='crest_commands.record_posted_finance_export_access_v157('+auth+',uuid,integer,text,text,text,text,integer)',page='crest_commands.business_source_page_v15(uuid,text,text,text[],integer)',grants=[...finance.map(signature=>({signature,role:'crest_finance_preview'})),{signature:page,role:'crest_export'},{signature:auditSignature,role:'crest_web'}];
let sql='-- Exact held157 runtime permissions and distinct v29 export handoff. No installation or real-data activation.\n'+audit+'\n';
for(const grant of grants)sql+='GRANT EXECUTE ON FUNCTION '+grant.signature+' TO '+grant.role+';\n';
await writeFile('planning/proposals/owner_actual_return157_runtime.sql',sql);await writeFile('planning/OWNER_ACTUAL_RETURN157_RUNTIME_ROUTINES.json',JSON.stringify({registered:false,productionActivation:false,normalApplicationAdmitted:false,requiresExact157ApplicationBuild:true,sha256:hash(sql),functions:[{signature:auditSignature,owner:'crest_command_owner'}],grants},null,2)+'\n');console.log(JSON.stringify({sha256:hash(sql),financeCommands:finance.length}));
