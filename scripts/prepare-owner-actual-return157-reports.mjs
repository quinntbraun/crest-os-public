import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
// Derive distinct held report functions from the checksum-verified156 release.
// No preceding function, original history, registration or runtime grant is changed.
const file='20270516185000_owner_money_report_coverage.sql',registry=JSON.parse(await readFile('supabase/migration-checksums.json','utf8')),bytes=await readFile('supabase/migrations/'+file),hash=value=>createHash('sha256').update(value).digest('hex');
if(registry.migrations.find(row=>row.file===file)?.sha256!==hash(bytes))throw Error('Exact registered report156 source required');
const baseline=bytes.toString(),start=baseline.indexOf('GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;'),end=baseline.indexOf('GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;');
if(start<0||end<=start)throw Error('Exact report156 definition boundaries required');
// Exclude the old export handoff function and its preceding role block.
let sql=baseline.slice(start,end);
const names=new Map([
 ['verify_owner_report_sources','verify_owner_actual_return_report_sources'],['owner_money_report_context','owner_actual_return_report_context'],
 ['read_fictional_trial_balance_v14','read_fictional_trial_balance_v15'],['read_fictional_recorded_income_statement_v5','read_fictional_recorded_income_statement_v6'],
 ['fictional_journal_body_v19','fictional_journal_body_v20'],['read_fictional_journal_v19','read_fictional_journal_v20'],
 ['read_fictional_receivable_aging_with_owner_money','read_fictional_receivable_aging_v157'],['read_fictional_customer_funds_with_owner_money','read_fictional_customer_funds_v157'],
 ['read_fictional_period_close_balance_controls_v4','read_fictional_period_close_balance_controls_v5'],
 ['save_fictional_period_close_physical_count_with_owner_money','save_fictional_period_close_physical_count_v157'],
 ['read_fictional_period_close_physical_counts_with_owner_money','read_fictional_period_close_physical_counts_v157'],
 ['read_fictional_period_close_physical_count_history_with_owner_money','read_fictional_period_close_physical_count_history_v157'],
 ['save_fictional_period_close_work_review_with_owner_money','save_fictional_period_close_work_review_v157'],
 ['read_fictional_period_close_work_review_history_with_owner_money','read_fictional_period_close_work_review_history_v157'],
 ['read_fictional_period_close_balance_reviews_with_owner_money','read_fictional_period_close_balance_reviews_v157'],
]);
for(const [oldName,newName]of names){if(newName.length>63||!sql.includes('CREATE FUNCTION crest_'+(oldName.startsWith('verify_')||oldName.startsWith('owner_')||oldName.startsWith('fictional_')?'private.':'commands.')+oldName+'('))throw Error('Distinct report function required: '+oldName);sql=sql.replaceAll(oldName+'(',newName+'(');}
function replace(a,b){if(sql.split(a).length!==2)throw Error('Exact report anchor required: '+a);sql=sql.replace(a,b);}
replace("e.template_version IN(2,3,4) AND num_nonnulls(e.owner_settlement_id,e.owner_funding_correction_id,e.owner_capital_return_reversal_id)=1","e.template_version IN(2,3,4,5) AND num_nonnulls(e.owner_settlement_id,e.owner_funding_correction_id,e.owner_capital_return_reversal_id,e.owner_actual_capital_return_id)=1");
// The independently dispatched P21v5 verifier remains mandatory before this context.
replace("'schemaVersion',14,'businessId',requested_business","'schemaVersion',15,'businessId',requested_business");
replace("'schemaVersion',5,'businessId',requested_business","'schemaVersion',6,'businessId',requested_business");
replace("'schemaVersion',19", "'schemaVersion',20");
replace("CASE WHEN event.owner_capital_return_reversal_id", "CASE WHEN event.owner_actual_capital_return_id IS NOT NULL THEN 'owner_actual_capital_return' WHEN event.owner_capital_return_reversal_id");
replace('coalesce(event.owner_capital_return_reversal_id,','coalesce(event.owner_actual_capital_return_id,event.owner_capital_return_reversal_id,');
replace("('owner_capital_return_reversal',event.owner_capital_return_reversal_id)","('owner_capital_return_reversal',event.owner_capital_return_reversal_id),('owner_actual_capital_return',event.owner_actual_capital_return_id)");
// Candidate commands are not executable by normal web/export/finance roles.
sql=sql.replace(/^GRANT EXECUTE ON FUNCTION[^\n]+ TO crest_finance_preview;\r?\n/gm,'');
const functions=[];let owner;for(const line of sql.split(/\r?\n/)){const role=/^SET LOCAL ROLE ([a-z_]+);$/.exec(line);if(role)owner=role[1];const created=/^CREATE FUNCTION ([a-z_.0-9]+)\(/.exec(line);if(created){if(!owner)throw Error('Report owner required');const name=created[1],escaped=name.replaceAll('.','\\.'),signature=new RegExp('(?:GRANT EXECUTE|REVOKE ALL) ON FUNCTION ('+escaped+'\\([^)]*\\))').exec(sql)?.[1];if(!signature)throw Error('Report signature required: '+name);functions.push({signature,owner});}}
if(functions.length!==15)throw Error('All15 distinct report routines required');
sql='-- Unregistered157 actual capital receipt report family. No default runtime admission.\n'+sql+'\nREVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;\n';
await writeFile('planning/proposals/owner_actual_return157_reports.sql',sql);await writeFile('planning/OWNER_ACTUAL_RETURN157_REPORT_ROUTINES.json',JSON.stringify({registered:false,productionActivation:false,predecessorSha256:hash(bytes),sha256:hash(sql),functions},null,2)+'\n');console.log(JSON.stringify({functions:functions.length,sha256:hash(sql)}));
